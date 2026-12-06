import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { verifyDocument } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import type { DocumentRecord } from '../types';

interface VerificationViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  onSelectDoc: (id: string) => void;
  onDocumentUpdated: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

export function VerificationView({
  documents,
  selectedDocId,
  onSelectDoc,
  onDocumentUpdated,
  onPreview,
  onGoToUpload,
}: VerificationViewProps) {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  async function handleRunVerification() {
    if (!selectedDoc) return;
    setRunning(true);
    setError(null);
    try {
      const { document } = await verifyDocument(selectedDoc.id);
      onDocumentUpdated(document);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to run document verification.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">Document Verification</h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Audit documents for internal consistency, missing signatures or dates, mathematical accuracy, and compliance readiness.
        </p>
      </div>

      {/* Document Selector Bar */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <ShieldCheck className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to run verification checks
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
                htmlFor="verification-document-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Select Document to Verify
              </label>
              <select
                id="verification-document-select"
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
                onClick={() => void handleRunVerification()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {running
                    ? 'Verifying Document...'
                    : selectedDoc?.verification
                      ? 'Re-verify Document'
                      : 'Verify Document'}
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

      {running && (
        <div
          aria-busy="true"
          className="bg-white rounded-2xl border border-[#E9EAF3] p-6 space-y-4"
        >
          <div className="h-6 w-56 rounded-lg bg-[#F7F8FC] animate-pulse" />
          <div className="h-16 rounded-xl bg-[#F7F8FC] animate-pulse" />
          <div className="h-40 rounded-xl bg-[#F7F8FC] animate-pulse" />
        </div>
      )}

      {/* Verification Results */}
      {!running && selectedDoc?.verification && (
        <div className="space-y-6">
          {/* Status Summary */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E9EAF3]">
              <div className="flex items-center gap-3">
                {selectedDoc.verification.overallStatus === 'Verified' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : selectedDoc.verification.overallStatus === 'Review Recommended' ? (
                  <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-red-600 shrink-0" />
                )}
                <div>
                  <h2 className="text-base font-bold text-[#20213A]">
                    Verification Outcome: {selectedDoc.verification.overallStatus}
                  </h2>
                  <p className="text-xs text-[#898BA2] tabular-nums mt-0.5">
                    {selectedDoc.name} · Audited{' '}
                    {formatShortDate(selectedDoc.verification.verifiedAt)}
                  </p>
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm sm:text-[15px] text-[#20213A] leading-relaxed">
              {selectedDoc.verification.summary}
            </p>
          </section>

          {/* Detailed Verification Checks */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <h2 className="text-base font-bold text-[#20213A] mb-4">
              Integrity &amp; Consistency Checks
            </h2>
            <ul className="divide-y divide-[#E9EAF3]">
              {selectedDoc.verification.checks.map((check, idx) => (
                <li
                  key={idx}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#20213A]">
                      {check.criterion}
                    </h3>
                    <p className="text-sm text-[#898BA2] mt-1 leading-relaxed">
                      {check.detail}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      check.status === 'Passed'
                        ? 'text-emerald-700'
                        : check.status === 'Needs Review'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {check.status === 'Passed' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : check.status === 'Needs Review' ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                    <span>{check.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Missing Elements & Compliance Notes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-3">
                Missing or Incomplete Elements
              </h2>
              {selectedDoc.verification.missingElements.length === 0 ? (
                <p className="text-sm text-[#898BA2]">
                  No missing required fields detected in this document.
                </p>
              ) : (
                <ul className="space-y-2.5 text-sm text-[#20213A]">
                  {selectedDoc.verification.missingElements.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-3">
                Compliance &amp; Audit Notes
              </h2>
              {selectedDoc.verification.complianceNotes.length === 0 ? (
                <p className="text-sm text-[#898BA2]">No additional compliance notes.</p>
              ) : (
                <ul className="space-y-2.5 text-sm text-[#20213A]">
                  {selectedDoc.verification.complianceNotes.map((note, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-[#7165EE] shrink-0 mt-0.5" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {!running && selectedDoc && !selectedDoc.verification && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-8 text-center">
          <ShieldCheck className="w-9 h-9 text-[#7165EE] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#20213A]">
            Ready to verify “{selectedDoc.name}”
          </h2>
          <p className="text-sm text-[#898BA2] mt-1 max-w-lg mx-auto">
            Click <span className="font-semibold text-[#20213A]">Verify Document</span> above to check completeness, date alignment, numeric accuracy, and compliance readiness.
          </p>
        </section>
      )}
    </div>
  );
}
