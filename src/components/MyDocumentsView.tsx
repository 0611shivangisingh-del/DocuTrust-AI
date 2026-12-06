import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Eye,
  FileSearch,
  FileText,
  Languages,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { UploadCard } from './UploadCard';
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentRecord,
  type NavSection,
} from '../types';
import {
  filterAndSortDocuments,
  formatFileSize,
  formatShortDate,
  getSortColumnAndDirection,
  toggleColumnSort,
  type DocumentSortBy,
  type SortColumn,
} from '../utils/documentLogic';

interface MyDocumentsViewProps {
  documents: DocumentRecord[];
  loading: boolean;
  onUploaded: (doc: DocumentRecord) => void;
  onCategoryChange: (docId: string, category: DocumentCategory) => Promise<void>;
  onPreview: (doc: DocumentRecord) => void;
  onDownload: (doc: DocumentRecord) => void;
  onDelete: (doc: DocumentRecord) => void;
  onNavigateWithDoc: (section: NavSection, docId: string) => void;
}

export function MyDocumentsView({
  documents,
  loading,
  onUploaded,
  onCategoryChange,
  onPreview,
  onDownload,
  onDelete,
  onNavigateWithDoc,
}: MyDocumentsViewProps) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<DocumentSortBy>('date-desc');
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { column: activeSortColumn, direction: activeSortDirection } =
    getSortColumnAndDirection(sortBy);

  function handleHeaderSort(column: SortColumn) {
    setSortBy((prev) => toggleColumnSort(prev, column));
  }

  function renderSortIcon(column: SortColumn) {
    if (activeSortColumn !== column) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-[#898BA2]/70" aria-hidden="true" />;
    }
    return activeSortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#7165EE]" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#7165EE]" aria-hidden="true" />
    );
  }

  const visibleDocuments = filterAndSortDocuments(documents, {
    query,
    category: selectedCategory,
    sortBy,
  });

  const filterOptions = ['All', ...DOCUMENT_CATEGORIES];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#20213A]">My Documents</h1>
          <p className="text-sm text-[#898BA2] mt-1">
            Organize, categorize, preview, and launch AI intelligence workflows on your files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadPanel((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showUploadPanel ? 'Hide Uploader' : 'Upload New Document'}</span>
        </button>
      </div>

      {showUploadPanel && (
        <UploadCard
          compact
          onUploaded={(doc) => {
            onUploaded(doc);
            setShowUploadPanel(false);
          }}
        />
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white rounded-2xl border border-[#E9EAF3] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#898BA2] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="documents-search" className="sr-only">
              Search documents
            </label>
            <input
              id="documents-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by file name, category, or content..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-[#F7F8FC]/60 text-[#20213A] placeholder:text-[#898BA2] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="documents-sort"
              className="text-xs font-medium text-[#898BA2] whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="documents-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DocumentSortBy)}
              className="px-3 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
            >
              <option value="date-desc">Date: Newest first</option>
              <option value="date-asc">Date: Oldest first</option>
              <option value="name-asc">Name: A–Z</option>
              <option value="name-desc">Name: Z–A</option>
              <option value="size-desc">Size: Largest first</option>
              <option value="size-asc">Size: Smallest first</option>
            </select>
          </div>
        </div>

        {/* Functional Category Filter Tabs */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter documents by category"
        >
          {filterOptions.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#7165EE] text-white'
                    : 'bg-[#F7F8FC] text-[#20213A] hover:bg-[#ECEEF8]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Document Table / List */}
      <div className="bg-white rounded-2xl border border-[#E9EAF3] overflow-hidden shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-14 rounded-xl bg-[#F7F8FC] animate-pulse" />
            ))}
          </div>
        ) : visibleDocuments.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <FileText className="w-9 h-9 text-[#898BA2] mx-auto mb-3" />
            <h2 className="text-base font-bold text-[#20213A]">No matching documents</h2>
            <p className="text-sm text-[#898BA2] mt-1 max-w-md mx-auto">
              {documents.length === 0
                ? 'Upload your first document to manage files and run AI analysis, verification, or simplification.'
                : 'Try clearing your search term or switching to another document category.'}
            </p>
            {documents.length === 0 && (
              <button
                type="button"
                onClick={() => setShowUploadPanel(true)}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Upload First Document</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9EAF3] bg-[#F7F8FC]/70 text-xs font-semibold text-[#898BA2]">
                  <th
                    className="py-3.5 px-5"
                    aria-sort={
                      activeSortColumn === 'name'
                        ? activeSortDirection === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('name')}
                      className={`inline-flex items-center gap-1.5 hover:text-[#20213A] transition-colors cursor-pointer ${
                        activeSortColumn === 'name' ? 'text-[#20213A]' : ''
                      }`}
                    >
                      <span>Document</span>
                      {renderSortIcon('name')}
                    </button>
                  </th>
                  <th className="py-3.5 px-3">Category</th>
                  <th
                    className="py-3.5 px-3 whitespace-nowrap"
                    aria-sort={
                      activeSortColumn === 'size'
                        ? activeSortDirection === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('size')}
                      className={`inline-flex items-center gap-1.5 hover:text-[#20213A] transition-colors cursor-pointer ${
                        activeSortColumn === 'size' ? 'text-[#20213A]' : ''
                      }`}
                    >
                      <span>Size</span>
                      {renderSortIcon('size')}
                    </button>
                  </th>
                  <th
                    className="py-3.5 px-3 whitespace-nowrap"
                    aria-sort={
                      activeSortColumn === 'date'
                        ? activeSortDirection === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                  >
                    <button
                      type="button"
                      onClick={() => handleHeaderSort('date')}
                      className={`inline-flex items-center gap-1.5 hover:text-[#20213A] transition-colors cursor-pointer ${
                        activeSortColumn === 'date' ? 'text-[#20213A]' : ''
                      }`}
                    >
                      <span>Uploaded</span>
                      {renderSortIcon('date')}
                    </button>
                  </th>
                  <th className="py-3.5 px-3 whitespace-nowrap">AI Workflows</th>
                  <th className="py-3.5 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EAF3] text-sm">
                {visibleDocuments.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-[#F7F8FC]/70 transition-colors"
                  >
                    <td className="py-3.5 px-5 max-w-[340px] xl:max-w-[420px]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-[#7165EE]" />
                        </div>
                        <div className="min-w-0">
                          <p
                            className="font-semibold text-[#20213A] truncate"
                            title={doc.name}
                          >
                            {doc.name}
                          </p>
                          <p className="text-xs text-[#898BA2] truncate">
                            {doc.mimeType === 'application/pdf' ? 'PDF Document' : 'Text Document'}
                            {doc.analysis ? ' · Analyzed' : ''}
                            {doc.verification ? ` · ${doc.verification.overallStatus}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <label htmlFor={`cat-${doc.id}`} className="sr-only">
                        Category for {doc.name}
                      </label>
                      <select
                        id={`cat-${doc.id}`}
                        value={doc.category}
                        onChange={(e) =>
                          void onCategoryChange(doc.id, e.target.value as DocumentCategory)
                        }
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
                      >
                        {DOCUMENT_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-3.5 px-3 text-xs text-[#898BA2] tabular-nums whitespace-nowrap">
                      {formatFileSize(doc.size)}
                    </td>

                    <td className="py-3.5 px-3 text-xs text-[#898BA2] tabular-nums whitespace-nowrap">
                      {formatShortDate(doc.uploadedAt)}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onNavigateWithDoc('analysis', doc.id)}
                          aria-label={`Analyze ${doc.name}`}
                          title="Run AI Document Analysis"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#5C50D9] hover:bg-[#7165EE]/10 transition-colors cursor-pointer"
                        >
                          <FileSearch className="w-3.5 h-3.5" />
                          <span>Analyze</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateWithDoc('verification', doc.id)}
                          aria-label={`Verify ${doc.name}`}
                          title="Run Document Verification"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#172D69] hover:bg-[#172D69]/8 transition-colors cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verify</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateWithDoc('simplify', doc.id)}
                          aria-label={`Simplify ${doc.name}`}
                          title="Simplify Document"
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#20213A] hover:bg-[#E9EAF3]/70 transition-colors cursor-pointer"
                        >
                          <Languages className="w-3.5 h-3.5" />
                          <span>Simplify</span>
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {confirmDeleteId === doc.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(doc);
                              setConfirmDeleteId(null);
                            }}
                            aria-label={`Confirm delete ${doc.name}`}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-xs font-medium text-[#20213A] transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreview(doc)}
                            aria-label={`Preview ${doc.name}`}
                            title="Preview"
                            className="p-2 rounded-lg text-[#898BA2] hover:text-[#20213A] hover:bg-[#E9EAF3]/60 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownload(doc)}
                            aria-label={`Download ${doc.name}`}
                            title="Download"
                            className="p-2 rounded-lg text-[#898BA2] hover:text-[#20213A] hover:bg-[#E9EAF3]/60 transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(doc.id)}
                            aria-label={`Delete ${doc.name}`}
                            title="Delete"
                            className="p-2 rounded-lg text-[#898BA2] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
