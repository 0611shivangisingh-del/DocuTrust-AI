import {
  DOCUMENT_CATEGORIES,
  type DocumentCategory,
  type DocumentRecord,
  type DocumentStats,
} from '../types';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.md', '.csv', '.json'] as const;

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
] as const;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Unknown date';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx === -1) return '';
  return filename.slice(idx).toLowerCase();
}

export function validateUploadFile(file: {
  name: string;
  size: number;
  type?: string;
}): { valid: true } | { valid: false; error: string } {
  const trimmedName = file.name.trim();
  if (!trimmedName) {
    return { valid: false, error: 'Please select a file with a valid filename.' };
  }

  const ext = getFileExtension(trimmedName);
  const extAllowed = (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
  const mimeAllowed =
    Boolean(file.type) &&
    (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type as string);

  if (!extAllowed && !mimeAllowed) {
    return {
      valid: false,
      error: 'Unsupported file type. Upload a PDF, TXT, MD, CSV, or JSON document.',
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected file is empty.' };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB upload limit.',
    };
  }

  return { valid: true };
}

export function inferDocumentCategory(filename: string): DocumentCategory {
  const lower = filename.toLowerCase();
  if (/(marks|marksheet|grade|transcript|report[_ -]?card|scorecard|result)/.test(lower)) {
    return 'Marks Card';
  }
  if (/(certif|cert_|diploma|degree|award|license|credential)/.test(lower)) {
    return 'Certificate';
  }
  if (/(bank|statement|passbook|account[_ -]?summary|checking|savings)/.test(lower)) {
    return 'Bank Statement';
  }
  if (/(legal|contract|agreement|nda|lease|msa|terms|addendum|sla|deed|affidavit|notice)/.test(lower)) {
    return 'Legal Document';
  }
  if (/(invoice|receipt|tax|budget|ledger|financial|billing|quote)/.test(lower)) {
    return 'Financial & Billing';
  }
  if (/(policy|compliance|audit|security|gdpr|soc2|privacy|iso)/.test(lower)) {
    return 'Compliance & Policy';
  }
  return 'General';
}

export function isValidCategory(value: string): value is DocumentCategory {
  return (DOCUMENT_CATEGORIES as readonly string[]).includes(value);
}

export function computeDocumentStats(documents: DocumentRecord[]): DocumentStats {
  const categoryCounts: Record<string, number> = {};
  let totalBytes = 0;
  let analyzedCount = 0;
  let verifiedCount = 0;
  let simplifiedCount = 0;

  for (const doc of documents) {
    totalBytes += doc.size;
    categoryCounts[doc.category] = (categoryCounts[doc.category] ?? 0) + 1;
    if (doc.analysis) analyzedCount += 1;
    if (doc.verification) verifiedCount += 1;
    if (doc.simplifications && Object.keys(doc.simplifications).length > 0) {
      simplifiedCount += 1;
    }
  }

  return {
    totalDocuments: documents.length,
    totalBytes,
    analyzedCount,
    verifiedCount,
    simplifiedCount,
    categoryCounts,
  };
}

export type DocumentSortBy =
  | 'date-desc'
  | 'date-asc'
  | 'name-asc'
  | 'name-desc'
  | 'size-desc'
  | 'size-asc';

export type SortColumn = 'date' | 'name' | 'size';

export function getSortColumnAndDirection(sortBy: DocumentSortBy): {
  column: SortColumn;
  direction: 'asc' | 'desc';
} {
  const [column, direction] = sortBy.split('-') as [SortColumn, 'asc' | 'desc'];
  return { column, direction };
}

export function toggleColumnSort(
  currentSort: DocumentSortBy,
  column: SortColumn
): DocumentSortBy {
  const active = getSortColumnAndDirection(currentSort);
  if (active.column === column) {
    const nextDir = active.direction === 'asc' ? 'desc' : 'asc';
    return `${column}-${nextDir}` as DocumentSortBy;
  }
  // Sensible defaults when switching columns: Name A->Z, Date newest first, Size largest first
  if (column === 'name') return 'name-asc';
  if (column === 'size') return 'size-desc';
  return 'date-desc';
}

export function filterAndSortDocuments(
  documents: DocumentRecord[],
  options: {
    query?: string;
    category?: string;
    sortBy?: DocumentSortBy;
  }
): DocumentRecord[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  const selectedCategory = options.category ?? 'All';
  const sortBy = options.sortBy ?? 'date-desc';

  const filtered = documents.filter((doc) => {
    const matchesCategory =
      selectedCategory === 'All' || doc.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (
      doc.name.toLowerCase().includes(normalizedQuery) ||
      doc.category.toLowerCase().includes(normalizedQuery) ||
      doc.textPreview.toLowerCase().includes(normalizedQuery)
    );
  });

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'name-asc':
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      case 'name-desc':
        return b.name.localeCompare(a.name, undefined, { sensitivity: 'base' });
      case 'size-desc':
        return b.size - a.size || a.name.localeCompare(b.name);
      case 'size-asc':
        return a.size - b.size || a.name.localeCompare(b.name);
      case 'date-asc': {
        const diff = new Date(a.uploadedAt).getTime() - new Date(b.uploadedAt).getTime();
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      }
      case 'date-desc':
      default: {
        const diff = new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime();
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      }
    }
  });
}

export function getUserInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
