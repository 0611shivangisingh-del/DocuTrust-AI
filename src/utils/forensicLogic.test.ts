import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHighlightedTextSegments,
  compareDocumentVersions,
  inspectDocumentForensics,
  sanitizeForPdfStandardFont,
  verifyFileMagicBytes,
} from './forensicLogic';
import type { SuspiciousRegion } from '../types';

test('verifyFileMagicBytes validates real PDF headers and rejects spoofed PDFs or binary text files', () => {
  const validPdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n%%EOF');
  assert.equal(verifyFileMagicBytes(validPdf, '.pdf').valid, true);

  const fakePdf = new TextEncoder().encode('MZ\x90\x00not a pdf');
  assert.equal(verifyFileMagicBytes(fakePdf, '.pdf').valid, false);

  const validText = new TextEncoder().encode('Hello legal world.');
  assert.equal(verifyFileMagicBytes(validText, '.txt').valid, true);

  const binaryAsText = new Uint8Array([0x48, 0x65, 0x00, 0x6c, 0x6f]);
  assert.equal(verifyFileMagicBytes(binaryAsText, '.txt').valid, false);
});

test('inspectDocumentForensics detects multiple PDF EOF revisions and placeholder markers accurately', () => {
  const pdfWithRevision = new TextEncoder().encode(
    '%PDF-1.7\n/Creator (TestEditor)\n/CreationDate (D:20260101)\n/ModDate (D:20260201)\n%%EOF\n%update\n%%EOF'
  );
  const result = inspectDocumentForensics({
    buffer: pdfWithRevision,
    mimeType: 'application/pdf',
    fullText: 'Signature Block: Pending Client Countersignature (Date field blank).',
    sha256: 'abc123',
  });

  assert.equal(result.security.pdfVersion, '1.7');
  assert.equal(result.security.incrementalUpdates, 1);
  assert.equal(result.security.creator, 'TestEditor');
  assert.ok(result.observations.some((o) => o.category === 'PDF Structure' && o.severity === 'Notable'));
  assert.ok(result.observations.some((o) => o.category === 'Metadata' && o.title.includes('timestamp')));
  assert.ok(result.observations.some((o) => o.category === 'Formatting' && o.title.includes('placeholder')));
});

test('compareDocumentVersions identifies added, removed, and unchanged lines between two versions', () => {
  const diff = compareDocumentVersions({
    baselineId: 'doc-v1',
    baselineName: 'Contract_v1.txt',
    baselineText: 'Fee: $50,000\nTerm: 12 months\nGoverning Law: Delaware',
    currentText: 'Fee: $84,000\nTerm: 12 months\nGoverning Law: Delaware\nAuto-Renewal: 60 days notice',
  });

  assert.deepEqual(diff.removedLines, ['Fee: $50,000']);
  assert.deepEqual(diff.addedLines, ['Fee: $84,000', 'Auto-Renewal: 60 days notice']);
  assert.equal(diff.unchangedCount, 2);
});

test('buildHighlightedTextSegments splits exact matches cleanly without mutating original text', () => {
  const source = 'Annual fee of $84,000 USD payable within 30 days. Signature pending.';
  const regions: SuspiciousRegion[] = [
    {
      id: 'r1',
      excerpt: '$84,000 USD',
      reason: 'Verify against purchase order',
      confidence: 'Medium',
      category: 'Content Inconsistency',
    },
    {
      id: 'r2',
      excerpt: 'Signature pending.',
      reason: 'Missing executed signature',
      confidence: 'High',
      category: 'Missing Context',
    },
  ];

  const segments = buildHighlightedTextSegments(source, regions);
  assert.equal(segments.map((s) => s.text).join(''), source);
  const highlighted = segments.filter((s) => Boolean(s.region));
  assert.equal(highlighted.length, 2);
  assert.equal(highlighted[0].region?.id, 'r1');
  assert.equal(highlighted[1].region?.id, 'r2');
});

test('sanitizeForPdfStandardFont converts curly punctuation safely for PDF fonts', () => {
  assert.equal(sanitizeForPdfStandardFont('“Hello” — test’s • value'), '"Hello" - test\'s * value');
});
