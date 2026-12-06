import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  Award,
  FileUp,
  GraduationCap,
  Landmark,
  Scale,
  Upload,
} from 'lucide-react';
import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentRecord,
} from '../types';
import {
  formatFileSize,
  inferDocumentCategory,
  validateUploadFile,
} from '../utils/documentLogic';
import { extractPdfTextFromFile } from '../utils/pdfHelper';
import { uploadDocument } from '../services/api';

interface UploadCardProps {
  onUploaded: (doc: DocumentRecord) => void;
  compact?: boolean;
  resetNoticeKey?: number;
}

const FEATURED_DOCUMENT_TYPES: Array<{
  category: DocumentCategory;
  label: string;
  hint: string;
  icon: typeof GraduationCap;
}> = [
  {
    category: 'Marks Card',
    label: 'Marks Card',
    hint: 'Grades & transcripts',
    icon: GraduationCap,
  },
  {
    category: 'Certificate',
    label: 'Certificate',
    hint: 'Degrees & awards',
    icon: Award,
  },
  {
    category: 'Bank Statement',
    label: 'Bank Statement',
    hint: 'Balances & ledger',
    icon: Landmark,
  },
  {
    category: 'Legal Document',
    label: 'Legal Document',
    hint: 'Contracts & leases',
    icon: Scale,
  },
];

export function UploadCard({
  onUploaded,
  compact = false,
  resetNoticeKey = 0,
}: UploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('Legal Document');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setSuccessMessage(null);
  }, [resetNoticeKey]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  function handleSelectFile(file: File | null) {
    setError(null);
    setSuccessMessage(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validation = validateUploadFile({
      name: file.name,
      size: file.size,
      type: file.type,
    });
    if (!validation.valid) {
      setError(validation.error);
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    const inferred = inferDocumentCategory(file.name);
    if (inferred !== 'General') {
      setCategory(inferred);
    }
  }

  function handleInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    handleSelectFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError('Select a document file to upload.');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setUploading(true);

    try {
      let extractedText = '';
      if (
        selectedFile.type === 'application/pdf' ||
        selectedFile.name.toLowerCase().endsWith('.pdf')
      ) {
        extractedText = await extractPdfTextFromFile(selectedFile);
      }

      const uploaded = await uploadDocument({
        file: selectedFile,
        category,
        extractedText: extractedText || undefined,
      });

      onUploaded(uploaded);
      setSelectedFile(null);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      setSuccessMessage(`Uploaded "${uploaded.name}" as ${uploaded.category}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      aria-labelledby="upload-document-heading"
      className="bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]"
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2
            id="upload-document-heading"
            className="text-base font-bold text-[#20213A]"
          >
            Upload Document
          </h2>
          <p className="text-sm text-[#898BA2] mt-0.5">
            Choose a document type and upload PDF, TXT, Markdown, CSV, or JSON files up to 10 MB.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Quick Document Type Selector */}
        <div>
          <p className="text-xs font-semibold text-[#20213A] mb-2">
            Document Type
          </p>
          <div
            className={`grid ${
              compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
            } gap-2.5`}
            role="group"
            aria-label="Quick select document type"
          >
            {FEATURED_DOCUMENT_TYPES.map((item) => {
              const Icon = item.icon;
              const isSelected = category === item.category;
              return (
                <button
                  key={item.category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setCategory(item.category)}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#7165EE] bg-[#7165EE]/8 text-[#20213A]'
                      : 'border-[#E9EAF3] bg-[#F7F8FC]/60 hover:bg-[#F7F8FC] hover:border-[#D5D8EC] text-[#20213A]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#7165EE] text-white'
                        : 'bg-white border border-[#E9EAF3] text-[#7165EE]'
                    }`}
                    aria-hidden="true"
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold truncate ${
                        isSelected ? 'text-[#5C50D9]' : 'text-[#20213A]'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#898BA2] truncate mt-0.5">
                      {item.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed transition-colors ${
            compact ? 'p-4' : 'p-5'
          } text-center ${
            isDragging
              ? 'border-[#7165EE] bg-[#7165EE]/6'
              : 'border-[#D5D8EC] bg-[#F7F8FC]/70 hover:border-[#7165EE]/60'
          }`}
        >
          <input
            ref={inputRef}
            id="document-file-input"
            type="file"
            accept=".pdf,.txt,.md,.csv,.json,application/pdf,text/plain,text/markdown,text/csv,application/json"
            onChange={handleInputChange}
            className="sr-only"
          />

          <div className="w-9 h-9 rounded-xl bg-[#7165EE]/10 text-[#7165EE] mx-auto flex items-center justify-center mb-2.5">
            <FileUp className="w-4 h-4" />
          </div>

          {selectedFile ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#20213A] truncate max-w-full">
                {selectedFile.name}
              </p>
              <p className="text-xs text-[#898BA2] tabular-nums">
                {formatFileSize(selectedFile.size)}
              </p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="mt-1.5 text-xs font-semibold text-[#7165EE] hover:text-[#5C50D9] cursor-pointer"
              >
                Choose a different file
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm text-[#20213A] font-medium">
                Drop a file here, or{' '}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="text-[#7165EE] hover:text-[#5C50D9] font-semibold underline underline-offset-2 cursor-pointer"
                >
                  browse from computer
                </button>
              </p>
              <p className="text-xs text-[#898BA2]">
                Selected type: <span className="font-medium text-[#20213A]">{category}</span>
              </p>
            </div>
          )}
        </div>

        {/* All Categories Dropdown + Upload CTA */}
        <div
          className={
            compact
              ? 'flex flex-col sm:flex-row items-stretch sm:items-end gap-3'
              : 'space-y-3'
          }
        >
          <div className={compact ? 'flex-1' : 'w-full'}>
            <label
              htmlFor="upload-category-select"
              className="block text-xs font-semibold text-[#20213A] mb-1.5"
            >
              Document Category
            </label>
            <select
              id="upload-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
            >
              {DOCUMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className={`${
              compact ? '' : 'w-full'
            } inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Uploading...' : 'Upload Document'}</span>
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {error}
          </p>
        )}

        {successMessage && (
          <p role="status" className="text-xs font-medium text-emerald-700">
            {successMessage}
          </p>
        )}
      </form>
    </section>
  );
}
