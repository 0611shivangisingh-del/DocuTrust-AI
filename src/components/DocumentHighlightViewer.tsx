import { useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Layers,
} from 'lucide-react';
import { fetchDocumentBlob } from '../services/api';
import { buildHighlightedTextSegments } from '../utils/forensicLogic';
import { loadPdfDocument } from '../utils/pdfHelper';
import type { DocumentRecord, SuspiciousRegion } from '../types';

interface DocumentHighlightViewerProps {
  document: DocumentRecord;
  regions: SuspiciousRegion[];
  onViewOriginal: (doc: DocumentRecord) => void;
}

interface PdfHighlightBox {
  regionId: string;
  pageNumber: number;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
  reason: string;
  category: SuspiciousRegion['category'];
}

interface PdfPageMetrics {
  pageNumber: number;
  boxes: PdfHighlightBox[];
}

function normalizeMatchText(str: string): string {
  return str.toLowerCase().replace(/\s+/g, ' ').trim();
}

function extractSignificantTokens(excerpt: string): string[] {
  return normalizeMatchText(excerpt)
    .split(/[^a-z0-9./:-]+/i)
    .filter((token) => token.length >= 4)
    .slice(0, 8);
}

export function DocumentHighlightViewer({
  document: doc,
  regions,
  onViewOriginal,
}: DocumentHighlightViewerProps) {
  const [highlightingEnabled, setHighlightingEnabled] = useState(true);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(
    regions[0]?.id ?? null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);

  // PDF state
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageHighlights, setPageHighlights] = useState<Record<number, PdfHighlightBox[]>>({});
  const [matchedRegionIds, setMatchedRegionIds] = useState<Set<string>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isPdf = doc.mimeType === 'application/pdf';

  useEffect(() => {
    setSelectedRegionId(regions[0]?.id ?? null);
  }, [regions, doc.id]);

  // Load original untouched document bytes and compute real PDF text-item matches
  useEffect(() => {
    let cancelled = false;
    let activePdf: pdfjsLib.PDFDocumentProxy | null = null;

    setLoading(true);
    setError(null);
    setTextContent(null);
    setPdfDoc(null);
    setCurrentPage(1);
    setTotalPages(0);
    setPageHighlights({});
    setMatchedRegionIds(new Set());

    async function loadDocumentForInspection() {
      try {
        const blob = await fetchDocumentBlob(doc.id, false);
        if (cancelled) return;

        if (isPdf) {
          const buffer = await blob.arrayBuffer();
          if (cancelled) return;
          const loadedPdf = await loadPdfDocument(buffer);
          if (cancelled) {
            await loadedPdf.cleanup();
            return;
          }
          activePdf = loadedPdf;
          setPdfDoc(loadedPdf);
          setTotalPages(loadedPdf.numPages);

          // Scan pages with PDF.js getTextContent to locate exact text coordinates (never invent boxes)
          const computedByPage: Record<number, PdfHighlightBox[]> = {};
          const matchedIds = new Set<string>();
          const scanLimit = Math.min(loadedPdf.numPages, 12);

          if (regions.length > 0) {
            for (let pageNum = 1; pageNum <= scanLimit; pageNum++) {
              const page = await loadedPdf.getPage(pageNum);
              if (cancelled) return;
              const viewport = page.getViewport({ scale: 1.0 });
              const content = await page.getTextContent();

              const items = content.items
                .filter((item) => 'str' in item && item.str.trim().length > 0)
                .map((item) => {
                  const textItem = item as {
                    str: string;
                    transform: number[];
                    width: number;
                    height: number;
                  };
                  const tx = pdfjsLib.Util.transform(viewport.transform, textItem.transform);
                  const fontHeight = Math.hypot(tx[2], tx[3]) || textItem.height || 10;
                  const x = tx[4];
                  const y = tx[5] - fontHeight;
                  const width = Math.max((textItem.width || 12) * viewport.scale, 14);
                  return {
                    str: textItem.str,
                    norm: normalizeMatchText(textItem.str),
                    x,
                    y,
                    width,
                    height: fontHeight * 1.25,
                  };
                });

              const boxes: PdfHighlightBox[] = [];

              for (const region of regions) {
                const normExcerpt = normalizeMatchText(region.excerpt);
                if (normExcerpt.length < 4) continue;
                const tokens = extractSignificantTokens(region.excerpt);

                // Match text items whose text appears directly inside the excerpt or matches a strong phrase
                const matchedItems = items.filter((item) => {
                  if (item.norm.length < 3) return false;
                  if (normExcerpt.includes(item.norm) && item.norm.length >= 6) {
                    return true;
                  }
                  if (item.norm.includes(normExcerpt)) {
                    return true;
                  }
                  if (tokens.length >= 2) {
                    const hits = tokens.filter((t) => item.norm.includes(t)).length;
                    return hits >= 2;
                  }
                  return false;
                });

                if (matchedItems.length > 0) {
                  matchedIds.add(region.id);
                  for (const hit of matchedItems.slice(0, 6)) {
                    const leftPct = Math.max(0, Math.min(98, (hit.x / viewport.width) * 100));
                    const topPct = Math.max(0, Math.min(98, (hit.y / viewport.height) * 100));
                    const widthPct = Math.max(
                      2,
                      Math.min(100 - leftPct, (hit.width / viewport.width) * 100)
                    );
                    const heightPct = Math.max(
                      1.6,
                      Math.min(100 - topPct, (hit.height / viewport.height) * 100)
                    );
                    boxes.push({
                      regionId: region.id,
                      pageNumber: pageNum,
                      leftPct,
                      topPct,
                      widthPct,
                      heightPct,
                      reason: region.reason,
                      category: region.category,
                    });
                  }
                }
              }

              if (boxes.length > 0) {
                computedByPage[pageNum] = boxes;
              }
            }
          }

          if (!cancelled) {
            setPageHighlights(computedByPage);
            setMatchedRegionIds(matchedIds);
          }
        } else {
          const rawText = await blob.text();
          if (!cancelled) {
            setTextContent(rawText);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load original document for highlight inspection.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDocumentForInspection();

    return () => {
      cancelled = true;
      if (activePdf) {
        void activePdf.cleanup();
      }
    };
  }, [doc.id, isPdf, regions]);

  // Render active PDF page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(currentPage);
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale: 1.35 });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: context, viewport, canvas }).promise;
      } catch {
        if (!cancelled) {
          setError('Unable to render PDF page.');
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage]);

  const textSegments = useMemo(() => {
    if (textContent === null) return [];
    if (!highlightingEnabled) {
      return [{ text: textContent }];
    }
    return buildHighlightedTextSegments(textContent, regions);
  }, [textContent, regions, highlightingEnabled]);

  const textMatchedIds = useMemo(() => {
    const ids = new Set<string>();
    if (textContent === null) return ids;
    for (const seg of buildHighlightedTextSegments(textContent, regions)) {
      if (seg.region) ids.add(seg.region.id);
    }
    return ids;
  }, [textContent, regions]);

  const effectiveMatchedIds = isPdf ? matchedRegionIds : textMatchedIds;
  const activePageBoxes: PdfPageMetrics['boxes'] = pageHighlights[currentPage] ?? [];

  function handleSelectRegion(region: SuspiciousRegion) {
    setSelectedRegionId(region.id);
    if (isPdf) {
      // Jump to the first page that actually matched this region
      const foundPage = Object.entries(pageHighlights).find(([, boxes]) =>
        boxes.some((b) => b.regionId === region.id)
      );
      if (foundPage) {
        setCurrentPage(Number(foundPage[0]));
      } else if (region.pageHint && region.pageHint >= 1 && region.pageHint <= totalPages) {
        setCurrentPage(region.pageHint);
      }
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-[#E9EAF3] overflow-hidden shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
      {/* Viewer Toolbar */}
      <div className="px-5 py-4 border-b border-[#E9EAF3] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#20213A]">
            Visual Inspection & Red Highlight Overlay
          </h2>
          <p className="text-xs text-[#898BA2] mt-0.5">
            Original uploaded file is preserved untouched. Highlights render as a non-destructive layer only where exact text matches exist.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={highlightingEnabled}
            onClick={() => setHighlightingEnabled((v) => !v)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              highlightingEnabled
                ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                : 'bg-white border-[#E9EAF3] text-[#20213A] hover:bg-[#F7F8FC]'
            }`}
          >
            {highlightingEnabled ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-[#898BA2]" />
            )}
            <span>
              Red Highlights: {highlightingEnabled ? 'On' : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewOriginal(doc)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-xs font-semibold text-[#20213A] transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#7165EE]" />
            <span>View Original Document</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Document Canvas/Text + Region Reasons List */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Left: Non-destructive visual document canvas */}
        <div className="xl:col-span-8 bg-[#F7F8FC] p-4 sm:p-5 border-b xl:border-b-0 xl:border-r border-[#E9EAF3]">
          {loading ? (
            <div className="h-[420px] flex flex-col items-center justify-center text-sm text-[#898BA2]">
              <div className="w-7 h-7 rounded-full border-2 border-[#7165EE] border-t-transparent animate-spin mb-3" />
              Loading original document for visual review...
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : isPdf ? (
            <div className="flex flex-col items-center">
              {totalPages > 1 && (
                <div className="mb-3 flex items-center gap-3 bg-white px-3.5 py-1.5 rounded-xl border border-[#E9EAF3] text-xs font-medium text-[#20213A]">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous PDF page"
                    className="p-1 rounded-lg hover:bg-[#F7F8FC] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="tabular-nums">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next PDF page"
                    className="p-1 rounded-lg hover:bg-[#F7F8FC] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="relative inline-block max-w-full rounded-xl overflow-hidden bg-white border border-[#E9EAF3] shadow-sm">
                <canvas ref={canvasRef} className="block max-w-full h-auto" />

                {/* Non-destructive Red Highlight Overlay Layer */}
                {highlightingEnabled && activePageBoxes.length > 0 && (
                  <div
                    aria-label="Suspicious region overlays"
                    className="absolute inset-0 pointer-events-none"
                  >
                    {activePageBoxes.map((box, idx) => {
                      const isSelected = selectedRegionId === box.regionId;
                      return (
                        <button
                          key={`${box.regionId}-${idx}`}
                          type="button"
                          title={box.reason}
                          onClick={() => setSelectedRegionId(box.regionId)}
                          style={{
                            left: `${box.leftPct}%`,
                            top: `${box.topPct}%`,
                            width: `${box.widthPct}%`,
                            height: `${box.heightPct}%`,
                          }}
                          className={`pointer-events-auto absolute rounded-sm transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-red-500/30 ring-2 ring-red-600'
                              : 'bg-red-500/20 ring-1 ring-red-500/80 hover:bg-red-500/30'
                          }`}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {highlightingEnabled && regions.length > 0 && activePageBoxes.length === 0 && (
                <p className="mt-3 text-xs text-[#898BA2] text-center max-w-md">
                  No exact text-coordinate match on page {currentPage}. Select a flagged item on the right to inspect its excerpt and explanation.
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-[#E9EAF3] p-5 max-h-[520px] overflow-y-auto">
              <pre className="whitespace-pre-wrap font-sans text-sm text-[#20213A] leading-relaxed">
                {textSegments.map((segment, idx) => {
                  if (!segment.region) {
                    return <span key={idx}>{segment.text}</span>;
                  }
                  const isSelected = selectedRegionId === segment.region.id;
                  return (
                    <mark
                      key={`${segment.region.id}-${idx}`}
                      onClick={() => setSelectedRegionId(segment.region!.id)}
                      title={segment.region.reason}
                      className={`rounded px-1 py-0.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-red-200 text-red-950 ring-1 ring-red-600'
                          : 'bg-red-100 text-red-900 hover:bg-red-200'
                      }`}
                    >
                      {segment.text}
                    </mark>
                  );
                })}
              </pre>
            </div>
          )}
        </div>

        {/* Right: Flagged Region Reasons Panel */}
        <div className="xl:col-span-4 p-4 sm:p-5 flex flex-col max-h-[580px] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E9EAF3]">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#7165EE]" />
              <h3 className="text-sm font-bold text-[#20213A]">
                Flagged Regions ({regions.length})
              </h3>
            </div>
            <span className="text-xs text-[#898BA2]">Click to focus</span>
          </div>

          {regions.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#898BA2]">
              No suspicious text regions were flagged in this check.
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {regions.map((region, idx) => {
                const isSelected = selectedRegionId === region.id;
                const hasVisualMatch = effectiveMatchedIds.has(region.id);
                return (
                  <button
                    key={region.id}
                    type="button"
                    onClick={() => handleSelectRegion(region)}
                    className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-red-50/70 border-red-300'
                        : 'bg-white border-[#E9EAF3] hover:bg-[#F7F8FC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-red-700 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Region {idx + 1} · {region.category}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#898BA2]">
                        {region.confidence} confidence
                      </span>
                    </div>

                    <p className="mt-2 text-xs font-mono text-[#20213A] bg-white/90 border border-red-200/70 rounded-lg px-2.5 py-1.5 break-words">
                      “{region.excerpt}”
                    </p>

                    <p className="mt-2 text-xs text-[#20213A] leading-relaxed">
                      {region.reason}
                    </p>

                    <p className="mt-2 text-[11px] text-[#898BA2]">
                      {hasVisualMatch
                        ? 'Highlighted on document preview'
                        : 'Text-referenced only (exact PDF box unavailable)'}
                      {region.pageHint ? ` · Page hint ${region.pageHint}` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
