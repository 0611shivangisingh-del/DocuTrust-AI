import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileSearch,
  Info,
  RefreshCw,
} from 'lucide-react';
import { analyzeDocument } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import type { DocumentRecord } from '../types';

interface AnalysisViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  onDocumentUpdated: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

export function AnalysisView({
  documents,
  selectedDocId,
  onSelectDoc,
  onDocumentUpdated,
  onPreview,
  onGoToUpload,
}: AnalysisViewProps) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  async function handleRunAnalysis() {
    if (!selectedDoc) return;
    setRunning(true);
    setError(null);
    try {
      const { document } = await analyzeDocument(selectedDoc.id);
      onDocumentUpdated(document);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to run AI document analysis.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">AI Document Analysis</h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Extract executive summaries, key entities, risk clauses, and recommended actions from your uploaded documents.
        </p>
      </div>

      {/* Document Selection & Action Bar */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <FileSearch className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to begin AI analysis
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
          <div className="flex flex-col lg:flex-row lg:items-end gap-4">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="analysis-document-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Select Document to Analyze
              </label>
              <select
                id="analysis-document-select"
                value={selectedDoc?.id ?? ''}
                onChange={(e) => {
                  onSelectDoc(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({doc.category} · {formatFileSize(doc.size)})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {selectedDoc && (
                <button
                  type="button"
                  onClick={() => onPreview(selectedDoc)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-sm font-medium text-[#20213A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#898BA2]" />
                  <span>Preview</span>
                </button>
              )}

              <button
                type="button"
                disabled={running || !selectedDoc}
                onClick={() => void handleRunAnalysis()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <FileSearch className="w-4 h-4" />
                )}
                <span>
                  {running
                    ? 'Analyzing Document...'
                    : selectedDoc?.analysis
                      ? 'Re-run AI Analysis'
                      : 'Run AI Analysis'}
                </span>
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
      </section>

      {/* Loading Skeleton */}
      {running && (
        <div
          aria-busy="true"
          className="bg-white rounded-2xl border border-[#E9EAF3] p-6 space-y-4"
        >
          <div className="h-5 w-48 rounded-lg bg-[#F7F8FC] animate-pulse" />
          <div className="h-20 rounded-xl bg-[#F7F8FC] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-32 rounded-xl bg-[#F7F8FC] animate-pulse" />
            <div className="h-32 rounded-xl bg-[#F7F8FC] animate-pulse" />
          </div>
        </div>
      )}

      {/* Structured Analysis Results */}
      {!running && selectedDoc?.analysis && (
        <div className="space-y-6">
          {/* Executive Summary */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E9EAF3]">
              <div>
                <h2 className="text-base font-bold text-[#20213A]">
                  Executive Summary
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5 tabular-nums">
                  {selectedDoc.analysis.documentType} · Analyzed{' '}
                  {formatShortDate(selectedDoc.analysis.analyzedAt)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#5C50D9]">
                {selectedDoc.name}
              </span>
            </div>
            <p className="mt-4 text-sm sm:text-[15px] text-[#20213A] leading-relaxed">
              {selectedDoc.analysis.summary}
            </p>
          </section>

          {/* Findings + Entities */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Key Findings
              </h2>
              <ul className="space-y-3">
                {selectedDoc.analysis.keyFindings.map((finding, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-[#20213A]">
                    <span className="text-xs font-bold text-[#7165EE] tabular-nums mt-0.5 shrink-0">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{finding}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Extracted Entities &amp; Terms
              </h2>
              {selectedDoc.analysis.entities.length === 0 ? (
                <p className="text-sm text-[#898BA2]">No specific entities extracted.</p>
              ) : (
                <dl className="divide-y divide-[#E9EAF3]">
                  {selectedDoc.analysis.entities.map((entity, idx) => (
                    <div key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      <dt className="text-xs font-medium text-[#898BA2]">
                        {entity.label}
                      </dt>
                      <dd className="text-sm font-semibold text-[#20213A] mt-0.5">
                        {entity.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          </div>

          {/* Risks & Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Identified Risks &amp; Watchpoints
              </h2>
              {selectedDoc.analysis.risks.length === 0 ? (
                <p className="text-sm text-[#898BA2]">No major risks flagged.</p>
              ) : (
                <ul className="divide-y divide-[#E9EAF3]">
                  {selectedDoc.analysis.risks.map((risk, idx) => (
                    <li key={idx} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-semibold text-[#20213A]">
                          {risk.title}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                            risk.severity === 'High'
                              ? 'text-red-700'
                              : risk.severity === 'Medium'
                                ? 'text-amber-700'
                                : 'text-[#5C50D9]'
                          }`}
                        >
                          {risk.severity === 'High' ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <Info className="w-3.5 h-3.5" />
                          )}
                          <span>{risk.severity} Priority</span>
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-[#898BA2] leading-relaxed">
                        {risk.explanation}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Recommended Next Steps
              </h2>
              <ul className="space-y-3">
                {selectedDoc.analysis.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#20213A]">
                    <CheckCircle2 className="w-4 h-4 text-[#7165EE] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{rec}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* Ready-to-run Empty Result State */}
      {!running && selectedDoc && !selectedDoc.analysis && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-8 text-center">
          <FileSearch className="w-9 h-9 text-[#7165EE] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#20213A]">
            Ready to analyze “{selectedDoc.name}”
          </h2>
          <p className="text-sm text-[#898BA2] mt-1 max-w-lg mx-auto">
            Click <span className="font-semibold text-[#20213A]">Run AI Analysis</span> above to generate a structured summary, key findings, extracted terms, and risk review powered by Gemini.
          </p>
        </section>
      )}
    </div>
  );
}
