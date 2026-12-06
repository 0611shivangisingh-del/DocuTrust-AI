import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDiff,
  Info,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
} from 'lucide-react';
import { detectDocumentModifications } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import { DocumentHighlightViewer } from './DocumentHighlightViewer';
import type {
  ConfirmedObservation,
  DocumentRecord,
  ModificationDetectionResult,
} from '../types';

interface ModificationDetectionViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  onDocumentUpdated: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

const RISK_STYLES: Record<ModificationDetectionResult['overallRiskLevel'], string> = {
  Low: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  Moderate: 'text-amber-700 bg-amber-50 border-amber-200',
  Elevated: 'text-red-700 bg-red-50 border-red-200',
};

function ObservationIcon({ severity }: { severity: ConfirmedObservation['severity'] }) {
  if (severity === 'Warning') {
    return <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />;
  }
  if (severity === 'Notable') {
    return <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />;
  }
  return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />;
}

export function ModificationDetectionView({
  documents,
  selectedDocId,
  onSelectDoc,
  onDocumentUpdated,
  onPreview,
  onGoToUpload,
}: ModificationDetectionViewProps) {
  const [compareDocId, setCompareDocId] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const comparableDocs = documents.filter((d) => d.id !== selectedDoc?.id);
  const report = selectedDoc?.modificationReport;

  async function handleRunDetection() {
    if (!selectedDoc) return;
    setRunning(true);
    setError(null);
    try {
      const { document } = await detectDocumentModifications(
        selectedDoc.id,
        compareDocId && compareDocId !== selectedDoc.id ? compareDocId : undefined
      );
      onDocumentUpdated(document);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to run suspicious modification detection.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">
          Suspicious Modification Detection
        </h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Inspect PDF structure, metadata signals, version differences, and AI-flagged anomalies with non-destructive red region highlighting.
        </p>
      </div>

      {/* Controls Card */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <ScanSearch className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to inspect for potential modifications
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-4">
              <label
                htmlFor="mod-target-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Target Document
              </label>
              <select
                id="mod-target-select"
                value={selectedDoc?.id ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  onSelectDoc(nextId);
                  if (compareDocId === nextId) setCompareDocId('');
                  setError(null);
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

            <div className="lg:col-span-4">
              <label
                htmlFor="mod-compare-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Compare Against Earlier Version (Optional)
              </label>
              <select
                id="mod-compare-select"
                value={compareDocId}
                onChange={(e) => {
                  setCompareDocId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                <option value="">None (single-document inspection)</option>
                {comparableDocs.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-4 flex flex-wrap items-center gap-2.5 justify-start sm:justify-end">
              {selectedDoc && (
                <button
                  type="button"
                  onClick={() => onPreview(selectedDoc)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-sm font-medium text-[#20213A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#898BA2]" />
                  <span>Original</span>
                </button>
              )}

              <button
                type="button"
                disabled={running || !selectedDoc}
                onClick={() => void handleRunDetection()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ScanSearch className="w-4 h-4" />
                )}
                <span>
                  {running
                    ? 'Inspecting...'
                    : report
                      ? 'Re-run Check'
                      : 'Detect Modifications'}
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
          <div className="h-5 w-52 rounded-lg bg-[#F7F8FC] animate-pulse" />
          <div className="h-20 rounded-xl bg-[#F7F8FC] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-40 rounded-xl bg-[#F7F8FC] animate-pulse" />
            <div className="h-40 rounded-xl bg-[#F7F8FC] animate-pulse" />
          </div>
        </div>
      )}

      {/* Detection Report */}
      {!running && report && selectedDoc && (
        <div className="space-y-6">
          {/* Summary Banner */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E9EAF3]">
              <div>
                <h2 className="text-base font-bold text-[#20213A]">
                  Modification Assessment Summary
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5 tabular-nums">
                  {selectedDoc.name} · Checked {formatShortDate(report.analyzedAt)}
                </p>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${RISK_STYLES[report.overallRiskLevel]}`}
              >
                Overall Indicator: {report.overallRiskLevel} Risk
              </span>
            </div>

            <p className="mt-4 text-sm text-[#20213A] leading-relaxed">
              {report.summary}
            </p>

            {/* Forensic Honesty Disclaimer */}
            <div className="mt-4 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5 flex items-start gap-2.5 text-xs text-[#20213A]">
              <Info className="w-4 h-4 text-[#172D69] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{report.disclaimer}</span>
            </div>
          </section>

          {/* Module 2: Visual Red Highlight Viewer */}
          <DocumentHighlightViewer
            document={selectedDoc}
            regions={report.suspiciousRegions}
            onViewOriginal={onPreview}
          />

          {/* Two-Column Distinction: Confirmed Observations vs AI Suspicions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Confirmed Deterministic Observations */}
            <section className="lg:col-span-6 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <div className="pb-3 border-b border-[#E9EAF3]">
                <h2 className="text-base font-bold text-[#20213A]">
                  Confirmed Factual Observations
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5">
                  Deterministic metadata, file structure, and formatting checks extracted directly from the file bytes.
                </p>
              </div>

              {report.confirmedObservations.length === 0 ? (
                <p className="mt-4 text-sm text-[#898BA2]">
                  No structural anomalies observed in file bytes.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {report.confirmedObservations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5 flex items-start gap-3"
                    >
                      <ObservationIcon severity={obs.severity} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-[#20213A]">
                            {obs.title}
                          </h3>
                          <span className="text-[11px] font-medium text-[#898BA2]">
                            {obs.category}
                          </span>
                        </div>
                        <p className="text-xs text-[#20213A] mt-1 leading-relaxed">
                          {obs.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Version Comparison Diff (if selected) + Integrity Hash */}
            <section className="lg:col-span-6 bg-white rounded-2xl border border-[#E9EAF3] p-6 space-y-5">
              <div>
                <div className="pb-3 border-b border-[#E9EAF3] flex items-center gap-2">
                  <FileDiff className="w-4 h-4 text-[#7165EE]" />
                  <div>
                    <h2 className="text-base font-bold text-[#20213A]">
                      Version Comparison & File Fingerprint
                    </h2>
                    <p className="text-xs text-[#898BA2] mt-0.5">
                      Cryptographic SHA-256 fingerprint and line-level version diff when a baseline is selected.
                    </p>
                  </div>
                </div>

                {selectedDoc.security?.sha256 && (
                  <div className="mt-4 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5">
                    <p className="text-xs font-semibold text-[#172D69]">
                      Original File SHA-256 Digest
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#20213A] break-all">
                      {selectedDoc.security.sha256}
                    </p>
                  </div>
                )}
              </div>

              {report.versionComparison ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#20213A]">
                      Compared with: {report.versionComparison.comparedDocumentName}
                    </span>
                    <span className="text-[#898BA2] tabular-nums">
                      {report.versionComparison.unchangedCount} unchanged ·{' '}
                      {report.versionComparison.addedLines.length} added ·{' '}
                      {report.versionComparison.removedLines.length} removed
                    </span>
                  </div>

                  {report.versionComparison.addedLines.length > 0 && (
                    <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3">
                      <p className="text-xs font-semibold text-emerald-800 mb-1.5">
                        Lines Present Only in Current Version
                      </p>
                      <ul className="space-y-1 text-xs text-emerald-950 font-mono">
                        {report.versionComparison.addedLines.slice(0, 8).map((line, idx) => (
                          <li key={idx} className="break-words">
                            + {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {report.versionComparison.removedLines.length > 0 && (
                    <div className="rounded-xl bg-red-50/70 border border-red-200 p-3">
                      <p className="text-xs font-semibold text-red-800 mb-1.5">
                        Lines Removed Compared to Baseline
                      </p>
                      <ul className="space-y-1 text-xs text-red-950 font-mono">
                        {report.versionComparison.removedLines.slice(0, 8).map((line, idx) => (
                          <li key={idx} className="break-words">
                            - {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#E9EAF3] p-5 text-center text-xs text-[#898BA2]">
                  Select another uploaded document in <span className="font-semibold text-[#20213A]">Compare Against Earlier Version</span> above to inspect factual line-by-line additions and removals.
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Empty Ready State */}
      {!running && selectedDoc && !report && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-8 text-center">
          <ScanSearch className="w-9 h-9 text-[#7165EE] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#20213A] wrap-anywhere">
            Ready to inspect “{selectedDoc.name}”
          </h2>
          <p className="text-sm text-[#898BA2] mt-1 max-w-xl mx-auto">
            Click <span className="font-semibold text-[#20213A]">Detect Modifications</span> to separate factual metadata observations from AI-flagged suspicious regions and inspect highlights directly on the document.
          </p>
        </section>
      )}
    </div>
  );
}
