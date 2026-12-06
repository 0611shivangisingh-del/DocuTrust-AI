import { useEffect, useState } from 'react';
import {
  Calendar,
  Eye,
  FileText,
  Info,
  RefreshCw,
  Scale,
  Users,
} from 'lucide-react';
import { processLegalDocument } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import type { AppLanguage, DocumentRecord, LegalClause } from '../types';

interface LegalProcessingViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  defaultLanguage: AppLanguage;
  onSelectDoc: (id: string) => void;
  onDocumentUpdated: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

const CLAUSE_RISK_CLASS: Record<LegalClause['riskLevel'], string> = {
  High: 'text-red-700',
  Medium: 'text-amber-700',
  Low: 'text-emerald-700',
};

export function LegalProcessingView({
  documents,
  selectedDocId,
  defaultLanguage,
  onSelectDoc,
  onDocumentUpdated,
  onPreview,
  onGoToUpload,
}: LegalProcessingViewProps) {
  const [language, setLanguage] = useState<AppLanguage>(defaultLanguage);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const legalResult = selectedDoc?.legalProcessing?.[language] ?? null;

  async function handleRunLegalProcessing() {
    if (!selectedDoc) return;
    setRunning(true);
    setError(null);
    try {
      const { document } = await processLegalDocument(selectedDoc.id, language);
      onDocumentUpdated(document);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process legal document.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">
          Legal Document Processing
        </h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Identify legal document type, parties, key dates, obligations, and clause-by-clause plain explanations in English or Hindi.
        </p>
      </div>

      {/* Controls Card */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <Scale className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a legal document to extract clauses, parties, and obligations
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
            <div className="lg:col-span-5">
              <label
                htmlFor="legal-doc-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Select Document
              </label>
              <select
                id="legal-doc-select"
                value={selectedDoc?.id ?? ''}
                onChange={(e) => {
                  onSelectDoc(e.target.value);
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

            <div className="lg:col-span-3">
              <label
                htmlFor="legal-language-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Explanation Language
              </label>
              <select
                id="legal-language-select"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value as AppLanguage);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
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
                  <span>Preview</span>
                </button>
              )}

              <button
                type="button"
                disabled={running || !selectedDoc}
                onClick={() => void handleRunLegalProcessing()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Scale className="w-4 h-4" />
                )}
                <span>
                  {running
                    ? 'Processing...'
                    : legalResult
                      ? 'Re-process'
                      : 'Process Legal Document'}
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
          <div className="h-5 w-48 rounded-lg bg-[#F7F8FC] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#F7F8FC] animate-pulse" />
          <div className="h-40 rounded-xl bg-[#F7F8FC] animate-pulse" />
        </div>
      )}

      {/* Results */}
      {!running && legalResult && selectedDoc && (
        <div className="space-y-6">
          {/* Document Type & Simplified Legal Overview */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E9EAF3]">
              <div>
                <h2 className="text-base font-bold text-[#20213A]">
                  {legalResult.legalDocumentType}
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5 tabular-nums">
                  {legalResult.jurisdictionOrContext} · Output: {legalResult.language} ·{' '}
                  {formatShortDate(legalResult.processedAt)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#5C50D9]">
                {selectedDoc.name}
              </span>
            </div>

            <p className="mt-4 text-sm sm:text-[15px] text-[#20213A] leading-relaxed">
              {legalResult.simplifiedOverview}
            </p>

            <div className="mt-4 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5 flex items-start gap-2.5 text-xs text-[#20213A]">
              <Info className="w-4 h-4 text-[#172D69] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{legalResult.disclaimer}</span>
            </div>
          </section>

          {/* Parties & Key Dates */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <div className="flex items-center gap-2 mb-4">
                <Users className="w-4 h-4 text-[#7165EE]" />
                <h2 className="text-base font-bold text-[#20213A]">
                  Parties Identified
                </h2>
              </div>

              {legalResult.parties.length === 0 ? (
                <p className="text-sm text-[#898BA2]">
                  No specific legal parties extracted.
                </p>
              ) : (
                <dl className="space-y-3">
                  {legalResult.parties.map((party, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5"
                    >
                      <dt className="text-sm font-bold text-[#20213A]">
                        {party.name}
                      </dt>
                      <dd className="text-xs text-[#898BA2] mt-0.5">
                        {party.role}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-[#7165EE]" />
                <h2 className="text-base font-bold text-[#20213A]">
                  Important Dates & Deadlines
                </h2>
              </div>

              {legalResult.keyDates.length === 0 ? (
                <p className="text-sm text-[#898BA2]">
                  No specific effective dates or deadlines extracted.
                </p>
              ) : (
                <div className="space-y-3">
                  {legalResult.keyDates.map((entry, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-3.5 flex flex-wrap items-start justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#20213A]">
                          {entry.label}
                        </p>
                        <p className="text-xs text-[#898BA2] mt-0.5">
                          {entry.significance}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#172D69] tabular-nums">
                        {entry.date}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Obligations Table */}
          {legalResult.obligations.length > 0 && (
            <section className="bg-white rounded-2xl border border-[#E9EAF3] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E9EAF3]">
                <h2 className="text-base font-bold text-[#20213A]">
                  Extracted Obligations & Responsibilities
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F7F8FC] border-b border-[#E9EAF3] text-xs font-semibold text-[#898BA2]">
                      <th className="py-3 px-6">Party</th>
                      <th className="py-3 px-4">Obligation</th>
                      <th className="py-3 px-6">Timeline / Condition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9EAF3] text-sm">
                    {legalResult.obligations.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-3.5 px-6 font-semibold text-[#172D69] whitespace-nowrap">
                          {item.party}
                        </td>
                        <td className="py-3.5 px-4 text-[#20213A] leading-relaxed">
                          {item.obligation}
                        </td>
                        <td className="py-3.5 px-6 text-xs text-[#898BA2] whitespace-nowrap">
                          {item.deadline}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Clause-by-Clause Breakdown (Preserving Original Verbatim Excerpt) */}
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex items-center gap-2 pb-4 border-b border-[#E9EAF3]">
              <FileText className="w-4 h-4 text-[#7165EE]" />
              <div>
                <h2 className="text-base font-bold text-[#20213A]">
                  Important Legal Clauses & Sections
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5">
                  Original verbatim wording is preserved alongside a plain-language explanation in {legalResult.language}.
                </p>
              </div>
            </div>

            {legalResult.importantClauses.length === 0 ? (
              <p className="mt-4 text-sm text-[#898BA2]">
                No discrete clauses were extracted from this document.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {legalResult.importantClauses.map((clause, idx) => (
                  <article
                    key={idx}
                    className="rounded-xl border border-[#E9EAF3] p-4 sm:p-5 bg-[#F7F8FC]/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#20213A]">
                        {clause.section ? `${clause.section} — ` : ''}
                        {clause.title}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${CLAUSE_RISK_CLASS[clause.riskLevel]}`}
                      >
                        {clause.riskLevel} Legal Impact
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="rounded-lg bg-white border border-[#E9EAF3] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#898BA2]">
                          Original Document Excerpt
                        </p>
                        <p className="mt-1.5 text-xs text-[#20213A] font-mono leading-relaxed">
                          “{clause.originalExcerpt}”
                        </p>
                      </div>

                      <div className="rounded-lg bg-white border border-[#E9EAF3] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C50D9]">
                          Plain Explanation ({legalResult.language})
                        </p>
                        <p className="mt-1.5 text-sm text-[#20213A] leading-relaxed">
                          {clause.plainExplanation}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Key Terms & Conditions */}
          {legalResult.termsAndConditions.length > 0 && (
            <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Key Terms & Conditions
              </h2>
              <ul className="space-y-2.5">
                {legalResult.termsAndConditions.map((term, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-[#20213A]"
                  >
                    <span className="text-xs font-bold text-[#7165EE] tabular-nums mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{term}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Ready State */}
      {!running && selectedDoc && !legalResult && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-8 text-center">
          <Scale className="w-9 h-9 text-[#7165EE] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#20213A] wrap-anywhere">
            Extract Legal Clauses & Obligations from “{selectedDoc.name}”
          </h2>
          <p className="text-sm text-[#898BA2] mt-1 max-w-xl mx-auto">
            Choose English or Hindi above and click{' '}
            <span className="font-semibold text-[#20213A]">
              Process Legal Document
            </span>{' '}
            to map parties, deadlines, verbatim clauses, and plain-language explanations.
          </p>
        </section>
      )}
    </div>
  );
}
