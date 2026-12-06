import { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileCheck2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import { fetchDocumentReportPdfBlob } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import { loadPdfDocument } from '../utils/pdfHelper';
import type { DocumentRecord, NavSection } from '../types';

interface ReportGenerationViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  onNavigateWithDoc: (section: NavSection, docId?: string) => void;
  onGoToUpload: () => void;
}

export function ReportGenerationView({
  documents,
  selectedDocId,
  onSelectDoc,
  onNavigateWithDoc,
  onGoToUpload,
}: ReportGenerationViewProps) {
  const [previewMode, setPreviewMode] = useState<'structured' | 'pdf'>('structured');
  const [downloading, setDownloading] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfTotalPages, setPdfTotalPages] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const legalResult =
    selectedDoc?.legalProcessing?.English ??
    (selectedDoc?.legalProcessing
      ? Object.values(selectedDoc.legalProcessing)[0]
      : undefined);

  // Load actual generated PDF from backend when user switches to Live PDF Preview
  useEffect(() => {
    if (previewMode !== 'pdf' || !selectedDoc) return;
    let cancelled = false;
    let loaded: pdfjsLib.PDFDocumentProxy | null = null;

    setLoadingPdf(true);
    setPdfError(null);
    setPdfDoc(null);
    setPdfPage(1);
    setPdfTotalPages(0);

    async function loadGeneratedPdf() {
      if (!selectedDoc) return;
      try {
        const blob = await fetchDocumentReportPdfBlob(selectedDoc.id, false);
        if (cancelled) return;
        const buffer = await blob.arrayBuffer();
        if (cancelled) return;
        const docProxy = await loadPdfDocument(buffer);
        if (cancelled) {
          await docProxy.cleanup();
          return;
        }
        loaded = docProxy;
        setPdfDoc(docProxy);
        setPdfTotalPages(docProxy.numPages);
      } catch (err) {
        if (!cancelled) {
          setPdfError(
            err instanceof Error
              ? err.message
              : 'Unable to generate PDF preview.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPdf(false);
        }
      }
    }

    void loadGeneratedPdf();

    return () => {
      cancelled = true;
      if (loaded) {
        void loaded.cleanup();
      }
    };
  }, [
    previewMode,
    selectedDoc?.id,
    selectedDoc?.analysis?.analyzedAt,
    selectedDoc?.verification?.verifiedAt,
    selectedDoc?.modificationReport?.analyzedAt,
    legalResult?.processedAt,
  ]);

  // Render active PDF report page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      try {
        const page = await pdfDoc.getPage(pdfPage);
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale: 1.3 });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      } catch {
        if (!cancelled) {
          setPdfError('Unable to render generated PDF page.');
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pdfPage]);

  async function handleDownloadPdf() {
    if (!selectedDoc) return;
    setDownloading(true);
    setPdfError(null);
    try {
      const blob = await fetchDocumentReportPdfBlob(selectedDoc.id, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const baseName = selectedDoc.name.replace(/\.[^.]+$/, '');
      link.href = url;
      link.download = `${baseName}_DocuTrust_Report.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Unable to download PDF report.'
      );
    } finally {
      setDownloading(false);
    }
  }

  const moduleChecklist: Array<{
    label: string;
    ready: boolean;
    section: NavSection;
  }> = [
    {
      label: 'AI Document Analysis',
      ready: Boolean(selectedDoc?.analysis),
      section: 'analysis',
    },
    {
      label: 'Document Verification',
      ready: Boolean(selectedDoc?.verification),
      section: 'verification',
    },
    {
      label: 'Suspicious Modification Check',
      ready: Boolean(selectedDoc?.modificationReport),
      section: 'modifications',
    },
    {
      label: 'Legal Document Processing',
      ready: Boolean(legalResult),
      section: 'legal',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">Report Generation</h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Preview and download a comprehensive 10-section PDF report combining document metadata, AI analysis, verification, legal clauses, and suspicious region findings.
        </p>
      </div>

      {/* Document Selection & Actions */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <FileCheck2 className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to generate an executive PDF intelligence report
            </p>
            <button
              type="button"
              onClick={onGoToUpload}
              className="mt-4 px-4 py-2 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Go to Dashboard Upload
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex-1 max-w-xl">
                <label
                  htmlFor="report-doc-select"
                  className="block text-xs font-semibold text-[#20213A] mb-1.5"
                >
                  Select Document for Report
                </label>
                <select
                  id="report-doc-select"
                  value={selectedDoc?.id ?? ''}
                  onChange={(e) => {
                    onSelectDoc(e.target.value);
                    setPdfError(null);
                  }}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
                >
                  {documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.name} ({formatFileSize(doc.size)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex rounded-xl border border-[#E9EAF3] bg-[#F7F8FC] p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('structured')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      previewMode === 'structured'
                        ? 'bg-white text-[#20213A] shadow-xs'
                        : 'text-[#898BA2] hover:text-[#20213A]'
                    }`}
                  >
                    Structured Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('pdf')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      previewMode === 'pdf'
                        ? 'bg-white text-[#20213A] shadow-xs'
                        : 'text-[#898BA2] hover:text-[#20213A]'
                    }`}
                  >
                    Live PDF Preview
                  </button>
                </div>

                <button
                  type="button"
                  disabled={downloading || !selectedDoc}
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  {downloading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{downloading ? 'Generating...' : 'Download PDF Report'}</span>
                </button>
              </div>
            </div>

            {/* Module Completeness Checklist */}
            {selectedDoc && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-4 border-t border-[#E9EAF3]">
                {moduleChecklist.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] px-3.5 py-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {item.ready ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-[#898BA2] shrink-0" />
                      )}
                      <span className="text-xs font-medium text-[#20213A] truncate">
                        {item.label}
                      </span>
                    </div>
                    {!item.ready && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateWithDoc(item.section, selectedDoc.id)
                        }
                        className="text-xs font-semibold text-[#5C50D9] hover:underline shrink-0 cursor-pointer"
                      >
                        Run
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {pdfError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
              >
                {pdfError}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Report Preview Body */}
      {selectedDoc && previewMode === 'pdf' && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E9EAF3]">
            <div>
              <h2 className="text-base font-bold text-[#20213A]">
                Rendered PDF Report Preview
              </h2>
              <p className="text-xs text-[#898BA2] mt-0.5">
                Live multi-page PDF generated by DocuTrust AI server using your current analysis records.
              </p>
            </div>
            {pdfTotalPages > 1 && (
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#20213A]">
                <button
                  type="button"
                  disabled={pdfPage <= 1}
                  onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous report page"
                  className="p-1.5 rounded-lg border border-[#E9EAF3] hover:bg-[#F7F8FC] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="tabular-nums">
                  Page {pdfPage} of {pdfTotalPages}
                </span>
                <button
                  type="button"
                  disabled={pdfPage >= pdfTotalPages}
                  onClick={() => setPdfPage((p) => Math.min(pdfTotalPages, p + 1))}
                  aria-label="Next report page"
                  className="p-1.5 rounded-lg border border-[#E9EAF3] hover:bg-[#F7F8FC] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-5 bg-[#F7F8FC] rounded-xl p-4 sm:p-6 flex justify-center min-h-[420px]">
            {loadingPdf ? (
              <div className="flex flex-col items-center justify-center text-sm text-[#898BA2]">
                <RefreshCw className="w-6 h-6 text-[#7165EE] animate-spin mb-2.5" />
                Generating formatted PDF report...
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="max-w-full h-auto rounded-lg bg-white border border-[#E9EAF3] shadow-sm"
              />
            )}
          </div>
        </section>
      )}

      {/* Structured 10-Section Report Preview */}
      {selectedDoc && previewMode === 'structured' && (
        <article className="bg-white rounded-2xl border border-[#E9EAF3] overflow-hidden shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
          {/* Branded Report Header */}
          <div className="bg-[#172D69] text-white px-6 py-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
                DocuTrust AI · Comprehensive Intelligence Report
              </p>
              <h2 className="text-xl font-bold mt-1">{selectedDoc.name}</h2>
            </div>
            <div className="text-xs text-indigo-100 text-right tabular-nums">
              <p>Category: {selectedDoc.category}</p>
              <p className="mt-0.5">Uploaded: {formatShortDate(selectedDoc.uploadedAt)}</p>
            </div>
          </div>

          <div className="p-6 space-y-6 divide-y divide-[#E9EAF3]">
            {/* 1. Document Information & 2. Document Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  1. Document Information
                </h3>
                <dl className="mt-2.5 space-y-1.5 text-xs text-[#20213A]">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#898BA2]">File Name</dt>
                    <dd className="font-medium text-right">{selectedDoc.name}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#898BA2]">File Size</dt>
                    <dd className="tabular-nums">{formatFileSize(selectedDoc.size)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#898BA2]">MIME Type</dt>
                    <dd>{selectedDoc.mimeType}</dd>
                  </div>
                  {selectedDoc.security?.sha256 && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-[#898BA2]">SHA-256</dt>
                      <dd className="font-mono text-[11px] truncate max-w-[220px]">
                        {selectedDoc.security.sha256}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  2. Document Type & Classification
                </h3>
                <p className="mt-2.5 text-sm font-semibold text-[#20213A]">
                  {legalResult?.legalDocumentType ||
                    selectedDoc.analysis?.documentType ||
                    selectedDoc.category}
                </p>
                <p className="mt-1 text-xs text-[#898BA2] leading-relaxed">
                  {legalResult?.jurisdictionOrContext ||
                    'Categorized in DocuTrust AI workspace. Run AI Analysis or Legal Processing for deeper classification.'}
                </p>
              </div>
            </div>

            {/* 3. Extracted Key Information */}
            <div className="pt-6">
              <h3 className="text-sm font-bold text-[#172D69]">
                3. Extracted Key Information
              </h3>
              {selectedDoc.analysis?.entities?.length ||
              legalResult?.parties?.length ||
              legalResult?.keyDates?.length ? (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedDoc.analysis?.entities.map((ent, idx) => (
                    <div
                      key={`ent-${idx}`}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3"
                    >
                      <p className="text-[11px] font-semibold text-[#898BA2]">
                        {ent.label}
                      </p>
                      <p className="text-xs font-semibold text-[#20213A] mt-0.5">
                        {ent.value}
                      </p>
                    </div>
                  ))}
                  {legalResult?.parties.map((party, idx) => (
                    <div
                      key={`party-${idx}`}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3"
                    >
                      <p className="text-[11px] font-semibold text-[#898BA2]">
                        Party ({party.role})
                      </p>
                      <p className="text-xs font-semibold text-[#20213A] mt-0.5">
                        {party.name}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#898BA2]">
                  Not yet extracted. Run AI Document Analysis or Legal Processing to populate entities, parties, and dates.
                </p>
              )}
            </div>

            {/* 4. AI Analysis Summary */}
            <div className="pt-6">
              <h3 className="text-sm font-bold text-[#172D69]">
                4. AI Analysis Summary
              </h3>
              <p className="mt-2 text-sm text-[#20213A] leading-relaxed">
                {selectedDoc.analysis?.summary ||
                  'AI Document Analysis has not yet been executed for this file.'}
              </p>
            </div>

            {/* 5. Important Legal Clauses */}
            <div className="pt-6">
              <h3 className="text-sm font-bold text-[#172D69]">
                5. Important Legal Clauses
              </h3>
              {legalResult?.importantClauses.length ? (
                <ul className="mt-3 space-y-2.5">
                  {legalResult.importantClauses.map((c, idx) => (
                    <li
                      key={idx}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5 text-xs"
                    >
                      <p className="font-bold text-[#20213A]">
                        {c.section ? `${c.section} — ` : ''}
                        {c.title} ({c.riskLevel} Impact)
                      </p>
                      <p className="mt-1 text-[#20213A] leading-relaxed">
                        {c.plainExplanation}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-[#898BA2]">
                  Legal Document Processing has not yet been executed for this file.
                </p>
              )}
            </div>

            {/* 6. Verification Results */}
            <div className="pt-6">
              <h3 className="text-sm font-bold text-[#172D69]">
                6. Verification Results
              </h3>
              {selectedDoc.verification ? (
                <div className="mt-2 space-y-2">
                  <p className="text-xs font-semibold text-[#20213A]">
                    Status: {selectedDoc.verification.overallStatus}
                  </p>
                  <p className="text-sm text-[#20213A] leading-relaxed">
                    {selectedDoc.verification.summary}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#898BA2]">
                  Document Verification has not yet been executed for this file.
                </p>
              )}
            </div>

            {/* 7. Suspicious Modifications & 8. Highlighted Regions */}
            <div className="pt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  7. Suspicious Modification Observations
                </h3>
                {selectedDoc.modificationReport ? (
                  <div className="mt-2 space-y-2 text-xs text-[#20213A]">
                    <p className="font-semibold">
                      Indicator: {selectedDoc.modificationReport.overallRiskLevel} Risk
                    </p>
                    <p className="leading-relaxed">
                      {selectedDoc.modificationReport.summary}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#898BA2]">
                    Suspicious Modification Detection has not yet been executed for this file.
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  8. Highlighted Suspicious Regions
                </h3>
                {selectedDoc.modificationReport?.suspiciousRegions.length ? (
                  <ul className="mt-2 space-y-2 text-xs">
                    {selectedDoc.modificationReport.suspiciousRegions.map((reg) => (
                      <li
                        key={reg.id}
                        className="rounded-lg bg-red-50/70 border border-red-200 p-2.5 text-[#20213A]"
                      >
                        <p className="font-semibold text-red-700">
                          {reg.category} ({reg.confidence} confidence)
                        </p>
                        <p className="font-mono text-[11px] mt-0.5">
                          “{reg.excerpt}”
                        </p>
                        <p className="mt-1">{reg.reason}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[#898BA2]">
                    No suspicious regions flagged yet.
                  </p>
                )}
              </div>
            </div>

            {/* 9. Recommendations / Observations & 10. Disclaimer */}
            <div className="pt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  9. Recommendations & Observations
                </h3>
                {selectedDoc.analysis?.recommendations.length ? (
                  <ul className="mt-2 space-y-1.5 text-xs text-[#20213A]">
                    {selectedDoc.analysis.recommendations.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <FileText className="w-3.5 h-3.5 text-[#7165EE] shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[#898BA2]">
                    Run AI Document Analysis to generate prioritized review recommendations.
                  </p>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#172D69]">
                  10. Legal & Forensic Disclaimer
                </h3>
                <p className="mt-2 text-xs text-[#898BA2] leading-relaxed">
                  This report is generated by DocuTrust AI for informational document review only. AI-assisted analysis does not constitute formal legal advice and cannot definitively prove or disprove forgery from appearance alone. Always consult a qualified legal or forensic professional for binding decisions.
                </p>
              </div>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
