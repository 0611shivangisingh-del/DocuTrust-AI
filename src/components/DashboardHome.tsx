import { useState } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  FileSearch,
  FileText,
  Languages,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { UploadCard } from './UploadCard';
import {
  computeDocumentStats,
  formatFileSize,
  formatShortDate,
} from '../utils/documentLogic';
import type { DocumentRecord, NavSection } from '../types';

interface DashboardHomeProps {
  documents: DocumentRecord[];
  loading: boolean;
  uploadNoticeResetKey: number;
  onUploaded: (doc: DocumentRecord) => void;
  onPreview: (doc: DocumentRecord) => void;
  onDownload: (doc: DocumentRecord) => void;
  onDelete: (doc: DocumentRecord) => void;
  onNavigateWithDoc: (section: NavSection, docId?: string) => void;
}

export function DashboardHome({
  documents,
  loading,
  uploadNoticeResetKey,
  onUploaded,
  onPreview,
  onDownload,
  onDelete,
  onNavigateWithDoc,
}: DashboardHomeProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const stats = computeDocumentStats(documents);
  const recentDocuments = documents.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Preserved Blue Gradient Hero Section */}
      <section className="rounded-2xl bg-gradient-to-br from-[#172D69] via-[#243B87] to-[#5C50D9] text-white p-6 sm:p-8 lg:p-10 shadow-[0_12px_32px_rgba(23,45,105,0.16)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs sm:text-sm font-medium text-indigo-200 tracking-wide">
              DocuTrust AI · Document Intelligence Workspace
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold leading-tight tracking-tight text-white">
              Understand your documents. Trust every detail.
            </h1>
            <p className="text-sm sm:text-[15px] text-indigo-100/90 leading-relaxed max-w-xl">
              Upload contracts, compliance policies, and financial records to extract critical findings, verify document integrity, and generate clear multi-language summaries in seconds.
            </p>

            {/* Feature Highlights */}
            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-indigo-50">
              <button
                type="button"
                onClick={() => onNavigateWithDoc('analysis')}
                className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
              >
                <FileSearch className="w-4 h-4 text-indigo-200" />
                <span>AI Clause &amp; Risk Analysis</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateWithDoc('verification')}
                className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-indigo-200" />
                <span>Integrity Verification</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateWithDoc('simplify')}
                className="inline-flex items-center gap-2 hover:text-white transition-colors cursor-pointer"
              >
                <Languages className="w-4 h-4 text-indigo-200" />
                <span>Plain-Language Simplification</span>
              </button>
            </div>
          </div>

          {/* Crisp Architectural Document Illustration */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end" aria-hidden="true">
            <svg
              viewBox="0 0 360 220"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full max-w-[330px] h-auto"
            >
              {/* Back layered sheet */}
              <rect
                x="56"
                y="14"
                width="196"
                height="182"
                rx="16"
                fill="white"
                fillOpacity="0.1"
                stroke="white"
                strokeOpacity="0.22"
              />
              {/* Front document card */}
              <rect
                x="34"
                y="26"
                width="206"
                height="180"
                rx="16"
                fill="white"
                fillOpacity="0.96"
              />
              {/* Document header bar */}
              <rect x="54" y="46" width="84" height="10" rx="5" fill="#172D69" />
              <rect x="54" y="64" width="132" height="6" rx="3" fill="#CBD0E8" />
              {/* Structured clauses */}
              <rect x="54" y="84" width="166" height="7" rx="3.5" fill="#E9EAF3" />
              <rect x="54" y="99" width="144" height="7" rx="3.5" fill="#E9EAF3" />
              <rect x="54" y="114" width="158" height="7" rx="3.5" fill="#E9EAF3" />
              {/* Highlighted AI insight block */}
              <rect
                x="54"
                y="134"
                width="166"
                height="50"
                rx="10"
                fill="#F4F3FF"
                stroke="#DAD6FE"
              />
              <rect x="68" y="148" width="76" height="7" rx="3.5" fill="#7165EE" />
              <rect x="68" y="163" width="128" height="6" rx="3" fill="#A69EF6" />

              {/* Verified Trust Shield Card */}
              <rect
                x="212"
                y="42"
                width="116"
                height="96"
                rx="16"
                fill="#172D69"
                stroke="white"
                strokeOpacity="0.28"
              />
              <circle cx="270" cy="78" r="21" fill="#7165EE" />
              <path
                d="M261 78.5L267 84.5L279.5 72"
                stroke="white"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect x="236" y="110" width="68" height="6" rx="3" fill="white" fillOpacity="0.9" />
              <rect x="246" y="122" width="48" height="5" rx="2.5" fill="white" fillOpacity="0.45" />

              {/* Bottom summary chip */}
              <rect
                x="224"
                y="152"
                width="104"
                height="44"
                rx="12"
                fill="white"
                fillOpacity="0.16"
                stroke="white"
                strokeOpacity="0.26"
              />
              <rect x="240" y="166" width="54" height="6" rx="3" fill="white" />
              <rect x="240" y="179" width="72" height="5" rx="2.5" fill="white" fillOpacity="0.6" />
            </svg>
          </div>
        </div>
      </section>

      {/* Document Statistics Row */}
      <section aria-label="Document statistics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#E9EAF3] px-5 py-4">
            <p className="text-xs font-medium text-[#898BA2]">Total Documents</p>
            <p className="mt-1.5 text-2xl font-bold text-[#20213A] tabular-nums">
              {stats.totalDocuments}
            </p>
            <p className="mt-1 text-xs text-[#898BA2] tabular-nums">
              {formatFileSize(stats.totalBytes)} stored
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E9EAF3] px-5 py-4">
            <p className="text-xs font-medium text-[#898BA2]">AI Analyzed</p>
            <p className="mt-1.5 text-2xl font-bold text-[#20213A] tabular-nums">
              {stats.analyzedCount}
            </p>
            <p className="mt-1 text-xs text-[#898BA2]">Structured insights ready</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E9EAF3] px-5 py-4">
            <p className="text-xs font-medium text-[#898BA2]">Verified Files</p>
            <p className="mt-1.5 text-2xl font-bold text-[#20213A] tabular-nums">
              {stats.verifiedCount}
            </p>
            <p className="mt-1 text-xs text-[#898BA2]">Integrity checks completed</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#E9EAF3] px-5 py-4">
            <p className="text-xs font-medium text-[#898BA2]">Simplified</p>
            <p className="mt-1.5 text-2xl font-bold text-[#20213A] tabular-nums">
              {stats.simplifiedCount}
            </p>
            <p className="mt-1 text-xs text-[#898BA2]">Plain-language versions</p>
          </div>
        </div>
      </section>

      {/* Main Overview Grid: Upload Card + Recent Documents */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5">
          <UploadCard
            onUploaded={onUploaded}
            resetNoticeKey={uploadNoticeResetKey}
          />
        </div>

        <section
          aria-labelledby="recent-documents-heading"
          className="xl:col-span-7 bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]"
        >
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2
                id="recent-documents-heading"
                className="text-base font-bold text-[#20213A]"
              >
                Recent Documents
              </h2>
              <p className="text-sm text-[#898BA2] mt-0.5">
                Quickly preview, inspect, or download your latest files.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateWithDoc('documents')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7165EE] hover:text-[#5C50D9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-16 rounded-xl bg-[#F7F8FC] animate-pulse"
                />
              ))}
            </div>
          ) : recentDocuments.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-[#E9EAF3] rounded-xl">
              <FileText className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
              <p className="text-sm font-semibold text-[#20213A]">
                No documents uploaded yet
              </p>
              <p className="text-xs text-[#898BA2] mt-1">
                Upload a PDF or text file on the left to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E9EAF3]">
              {recentDocuments.map((doc) => (
                <li
                  key={doc.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-4 h-4 text-[#7165EE]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#20213A] truncate" title={doc.name}>
                        {doc.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#898BA2] tabular-nums">
                        <span>{doc.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatFileSize(doc.size)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDate(doc.uploadedAt)}</span>
                      </div>
                    </div>
                  </div>

                  {confirmDeleteId === doc.id ? (
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(doc);
                          setConfirmDeleteId(null);
                        }}
                        aria-label={`Confirm delete ${doc.name}`}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-xs font-medium text-[#20213A] transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => onNavigateWithDoc('analysis', doc.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#5C50D9] bg-[#7165EE]/8 hover:bg-[#7165EE]/15 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Analyze
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreview(doc)}
                        aria-label={`Preview ${doc.name}`}
                        title="Preview document"
                        className="p-2 rounded-lg text-[#898BA2] hover:text-[#20213A] hover:bg-[#F7F8FC] transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownload(doc)}
                        aria-label={`Download ${doc.name}`}
                        title="Download document"
                        className="p-2 rounded-lg text-[#898BA2] hover:text-[#20213A] hover:bg-[#F7F8FC] transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Delete ${doc.name}`}
                        title="Delete document"
                        className="p-2 rounded-lg text-[#898BA2] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
