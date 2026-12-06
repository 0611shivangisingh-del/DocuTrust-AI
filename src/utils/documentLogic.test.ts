import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDocumentStats,
  filterAndSortDocuments,
  formatFileSize,
  getUserInitials,
  inferDocumentCategory,
  toggleColumnSort,
  validateUploadFile,
} from './documentLogic';
import type { DocumentRecord } from '../types';

const sampleDocs: DocumentRecord[] = [
  {
    id: 'doc-1',
    name: 'Master_Services_Agreement.pdf',
    mimeType: 'application/pdf',
    size: 204800,
    category: 'Legal Document',
    uploadedAt: '2026-12-01T10:00:00.000Z',
    textPreview: 'Agreement between Northstar Corp and Apex Systems.',
    analysis: {
      summary: 'Standard MSA.',
      documentType: 'Service Agreement',
      keyFindings: ['30-day termination notice'],
      entities: [],
      risks: [],
      recommendations: [],
      analyzedAt: '2026-12-01T10:05:00.000Z',
    },
  },
  {
    id: 'doc-2',
    name: 'Q4_Invoice_8821.txt',
    mimeType: 'text/plain',
    size: 4096,
    category: 'Financial & Billing',
    uploadedAt: '2026-12-03T12:00:00.000Z',
    textPreview: 'Total due: $14,250.00 net 30.',
    verification: {
      overallStatus: 'Verified',
      summary: 'Consistent totals.',
      checks: [],
      missingElements: [],
      complianceNotes: [],
      verifiedAt: '2026-12-03T12:05:00.000Z',
    },
  },
  {
    id: 'doc-3',
    name: 'Security_Compliance_Policy.pdf',
    mimeType: 'application/pdf',
    size: 102400,
    category: 'Compliance & Policy',
    uploadedAt: '2026-12-02T09:00:00.000Z',
    textPreview: 'Annual encryption and access review controls.',
    simplifications: {
      Spanish: {
        language: 'Spanish',
        readingLevel: 'Plain language',
        plainSummary: 'Resumen de politica.',
        keyPoints: [],
        glossary: [],
        actionItems: [],
        simplifiedAt: '2026-12-02T09:10:00.000Z',
      },
    },
  },
];

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(1024 * 1024 * 2.5), '2.50 MB');
  assert.equal(formatFileSize(-10), '0 B');
});

test('validateUploadFile accepts valid files and rejects invalid types or sizes', () => {
  assert.deepEqual(
    validateUploadFile({ name: 'contract.pdf', size: 12000, type: 'application/pdf' }),
    { valid: true }
  );
  assert.equal(
    validateUploadFile({ name: 'script.exe', size: 1024, type: 'application/octet-stream' }).valid,
    false
  );
  assert.equal(
    validateUploadFile({ name: 'empty.txt', size: 0, type: 'text/plain' }).valid,
    false
  );
  assert.equal(
    validateUploadFile({ name: 'huge.pdf', size: 12 * 1024 * 1024, type: 'application/pdf' }).valid,
    false
  );
});

test('inferDocumentCategory maps Marks Card, Certificate, Bank Statement, Legal Document, and other filenames', () => {
  assert.equal(inferDocumentCategory('Semester_4_Marks_Card.pdf'), 'Marks Card');
  assert.equal(inferDocumentCategory('Degree_Certificate_2026.pdf'), 'Certificate');
  assert.equal(inferDocumentCategory('HDFC_Bank_Statement_Nov.pdf'), 'Bank Statement');
  assert.equal(inferDocumentCategory('Vendor_NDA_2026.pdf'), 'Legal Document');
  assert.equal(inferDocumentCategory('Q3_Tax_Invoice.pdf'), 'Financial & Billing');
  assert.equal(inferDocumentCategory('SOC2_Security_Policy.pdf'), 'Compliance & Policy');
  assert.equal(inferDocumentCategory('meeting_notes.txt'), 'General');
});

test('computeDocumentStats aggregates counts and bytes accurately', () => {
  const stats = computeDocumentStats(sampleDocs);
  assert.equal(stats.totalDocuments, 3);
  assert.equal(stats.totalBytes, 204800 + 4096 + 102400);
  assert.equal(stats.analyzedCount, 1);
  assert.equal(stats.verifiedCount, 1);
  assert.equal(stats.simplifiedCount, 1);
  assert.equal(stats.categoryCounts['Legal Document'], 1);
});

test('filterAndSortDocuments filters by search query and category and sorts by date, name, and size', () => {
  const dateDesc = filterAndSortDocuments(sampleDocs, { sortBy: 'date-desc' });
  assert.deepEqual(
    dateDesc.map((d) => d.id),
    ['doc-2', 'doc-3', 'doc-1']
  );

  const dateAsc = filterAndSortDocuments(sampleDocs, { sortBy: 'date-asc' });
  assert.deepEqual(
    dateAsc.map((d) => d.id),
    ['doc-1', 'doc-3', 'doc-2']
  );

  const nameAsc = filterAndSortDocuments(sampleDocs, { sortBy: 'name-asc' });
  assert.deepEqual(
    nameAsc.map((d) => d.id),
    ['doc-1', 'doc-2', 'doc-3']
  );

  const nameDesc = filterAndSortDocuments(sampleDocs, { sortBy: 'name-desc' });
  assert.deepEqual(
    nameDesc.map((d) => d.id),
    ['doc-3', 'doc-2', 'doc-1']
  );

  const legalOnly = filterAndSortDocuments(sampleDocs, { category: 'Legal Document' });
  assert.deepEqual(
    legalOnly.map((d) => d.id),
    ['doc-1']
  );

  const searchResult = filterAndSortDocuments(sampleDocs, { query: 'encryption' });
  assert.deepEqual(
    searchResult.map((d) => d.id),
    ['doc-3']
  );

  const bySizeDesc = filterAndSortDocuments(sampleDocs, { sortBy: 'size-desc' });
  assert.deepEqual(
    bySizeDesc.map((d) => d.id),
    ['doc-1', 'doc-3', 'doc-2']
  );

  const bySizeAsc = filterAndSortDocuments(sampleDocs, { sortBy: 'size-asc' });
  assert.deepEqual(
    bySizeAsc.map((d) => d.id),
    ['doc-2', 'doc-3', 'doc-1']
  );
});

test('toggleColumnSort toggles active column direction and applies sensible defaults on column switch', () => {
  assert.equal(toggleColumnSort('date-desc', 'date'), 'date-asc');
  assert.equal(toggleColumnSort('date-asc', 'date'), 'date-desc');
  assert.equal(toggleColumnSort('date-desc', 'name'), 'name-asc');
  assert.equal(toggleColumnSort('name-asc', 'name'), 'name-desc');
  assert.equal(toggleColumnSort('name-desc', 'size'), 'size-desc');
  assert.equal(toggleColumnSort('size-desc', 'size'), 'size-asc');
});

test('getUserInitials returns clean uppercase initials', () => {
  assert.equal(getUserInitials('Elena Vance'), 'EV');
  assert.equal(getUserInitials('Shivangi'), 'SH');
  assert.equal(getUserInitials(''), 'U');
});
