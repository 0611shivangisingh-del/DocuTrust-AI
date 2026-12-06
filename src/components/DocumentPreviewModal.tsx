import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { fetchDocumentBlob } from '../services/api';
import { loadPdfDocument } from '../utils/pdfHelper';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import type { DocumentRecord } from '../types';

interface DocumentPreviewModalProps {
  document: DocumentRecord | null;
  onClose: () => void;
  onDownload: (doc: DocumentRecord) => void;
}

export function DocumentPreviewModal({
  document: doc,
  onClose,
  onDownload,
}: DocumentPreviewModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.15);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setTextContent(null);
    setPdfDoc(null);
    setPageNumber(1);
    setNumPages(0);

    async function loadFile() {
      try {
        const blob = await fetchDocumentBlob(doc!.id, false);
        if (cancelled) return;

        if (doc!.mimeType === 'application/pdf') {
          const buffer = await blob.arrayBuffer();
          const loadedPdf = await loadPdfDocument(buffer);
          if (cancelled) return;
          setPdfDoc(loadedPdf);
          setNumPages(loadedPdf.numPages);
        } else {
          const text = await blob.text();
          if (cancelled) return;
          setTextContent(text);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to preview document.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadFile();
    return () => {
      cancelled = true;
    };
  }, [doc]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    async function renderPage() {
      try {
        const page = await pdfDoc!.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: context,
          viewport,
          canvas,
        }).promise;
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
  }, [pdfDoc, pageNumber, scale]);

  useEffect(() => {
    if (!doc) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#172D69]/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-4xl max-h-[88vh] bg-white rounded-2xl border border-[#E9EAF3] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E9EAF3] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#7165EE]/10 text-[#7165EE] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="preview-modal-title"
                className="text-base font-bold text-[#20213A] truncate"
              >
                {doc.name}
              </h2>
              <p className="text-xs text-[#898BA2] tabular-nums">
                {doc.category} · {formatFileSize(doc.size)} · {formatShortDate(doc.uploadedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(doc)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-xs font-semibold text-[#20213A] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-2 rounded-xl text-[#898BA2] hover:text-[#20213A] hover:bg-[#F7F8FC] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PDF Controls Toolbar */}
        {pdfDoc && numPages > 0 && (
          <div className="px-5 py-2.5 bg-[#F7F8FC] border-b border-[#E9EAF3] flex items-center justify-between gap-4 text-xs shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="p-1.5 rounded-lg border border-[#E9EAF3] bg-white disabled:opacity-40 hover:bg-[#F7F8FC] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-medium text-[#20213A] tabular-nums">
                Page {pageNumber} of {numPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
                className="p-1.5 rounded-lg border border-[#E9EAF3] bg-white disabled:opacity-40 hover:bg-[#F7F8FC] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.7, Number((s - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="p-1.5 rounded-lg border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-medium text-[#20213A] tabular-nums w-12 text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(2, Number((s + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="p-1.5 rounded-lg border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Preview Body */}
        <div className="flex-1 overflow-auto bg-[#F7F8FC] p-5 sm:p-6">
          {loading ? (
            <div className="py-16 text-center text-sm text-[#898BA2]">
              Loading document preview...
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-red-600">{error}</p>
              <p className="text-xs text-[#898BA2] mt-1">
                You can still download the original file using the button above.
              </p>
            </div>
          ) : pdfDoc ? (
            <div className="flex justify-center">
              <canvas
                ref={canvasRef}
                className="bg-white rounded-lg shadow-md border border-[#E9EAF3] max-w-full h-auto"
              />
            </div>
          ) : (
            <pre className="bg-white rounded-xl border border-[#E9EAF3] p-6 text-sm text-[#20213A] whitespace-pre-wrap leading-relaxed font-sans max-w-3xl mx-auto">
              {textContent ?? doc.textPreview}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
