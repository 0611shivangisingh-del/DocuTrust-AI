import { useEffect, useState } from 'react';
import {
  CheckSquare,
  Eye,
  Languages,
  RefreshCw,
} from 'lucide-react';
import { simplifyDocument } from '../services/api';
import { formatFileSize, formatShortDate } from '../utils/documentLogic';
import {
  SIMPLIFY_LANGUAGES,
  type AppLanguage,
  type DocumentRecord,
  type SimplifyLanguage,
} from '../types';

interface SimplifyViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  defaultLanguage?: AppLanguage;
  onSelectDoc: (id: string) => void;
  onDocumentUpdated: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

export function SimplifyView({
  documents,
  selectedDocId,
  defaultLanguage = 'English',
  onSelectDoc,
  onDocumentUpdated,
  onPreview,
  onGoToUpload,
}: SimplifyViewProps) {
  const [language, setLanguage] = useState<SimplifyLanguage>(defaultLanguage);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  const activeSimplification = selectedDoc?.simplifications?.[language] ?? null;

  async function handleRunSimplification() {
    if (!selectedDoc) return;
    setRunning(true);
    setError(null);
    try {
      const { document } = await simplifyDocument(selectedDoc.id, language);
      onDocumentUpdated(document);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to simplify document.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">Simplify Documents</h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Translate dense legal, financial, or policy text into clear everyday language in your preferred language.
        </p>
      </div>

      {/* Document + Language Selection Controls */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 sm:p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <Languages className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to generate a simplified version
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
                htmlFor="simplify-document-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Select Document
              </label>
              <select
                id="simplify-document-select"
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
                htmlFor="simplify-language-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Output Language
              </label>
              <select
                id="simplify-language-select"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value as SimplifyLanguage);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                {SIMPLIFY_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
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
                  <span>Preview</span>
                </button>
              )}

              <button
                type="button"
                disabled={running || !selectedDoc}
                onClick={() => void handleRunSimplification()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                {running ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Languages className="w-4 h-4" />
                )}
                <span>
                  {running
                    ? 'Simplifying...'
                    : activeSimplification
                      ? 'Regenerate'
                      : 'Simplify Document'}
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
          <div className="h-5 w-44 rounded-lg bg-[#F7F8FC] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#F7F8FC] animate-pulse" />
          <div className="h-32 rounded-xl bg-[#F7F8FC] animate-pulse" />
        </div>
      )}

      {/* Simplified Output */}
      {!running && activeSimplification && selectedDoc && (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E9EAF3]">
              <div>
                <h2 className="text-base font-bold text-[#20213A]">
                  Plain-Language Summary
                </h2>
                <p className="text-xs text-[#898BA2] mt-0.5 tabular-nums">
                  {activeSimplification.language} · {activeSimplification.readingLevel} ·{' '}
                  {formatShortDate(activeSimplification.simplifiedAt)}
                </p>
              </div>
              <span className="text-xs font-medium text-[#5C50D9]">
                {selectedDoc.name}
              </span>
            </div>
            <p className="mt-4 text-sm sm:text-[15px] text-[#20213A] leading-relaxed">
              {activeSimplification.plainSummary}
            </p>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Key Takeaways
              </h2>
              <ul className="space-y-3">
                {activeSimplification.keyPoints.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#20213A]">
                    <span className="text-xs font-bold text-[#7165EE] tabular-nums mt-0.5 shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                What You Need to Do
              </h2>
              <ul className="space-y-3">
                {activeSimplification.actionItems.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#20213A]">
                    <CheckSquare className="w-4 h-4 text-[#7165EE] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {activeSimplification.glossary.length > 0 && (
            <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6">
              <h2 className="text-base font-bold text-[#20213A] mb-4">
                Complex Terms Explained Simply
              </h2>
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeSimplification.glossary.map((entry, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4"
                  >
                    <dt className="text-sm font-bold text-[#172D69]">
                      {entry.term}
                    </dt>
                    <dd className="text-sm text-[#20213A] mt-1 leading-relaxed">
                      {entry.meaning}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}

      {!running && selectedDoc && !activeSimplification && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] p-8 text-center">
          <Languages className="w-9 h-9 text-[#7165EE] mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#20213A] wrap-anywhere">
            Simplify “{selectedDoc.name}” into {language}
          </h2>
          <p className="text-sm text-[#898BA2] mt-1 max-w-lg mx-auto">
            Choose any supported output language above and click{' '}
            <span className="font-semibold text-[#20213A]">Simplify Document</span> to generate a clear summary, term glossary, and action checklist.
          </p>
        </section>
      )}
    </div>
  );
}
