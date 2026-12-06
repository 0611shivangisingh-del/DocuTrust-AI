import type {
  ConfirmedObservation,
  DocumentSecurityMetadata,
  SuspiciousRegion,
  VersionDiffSummary,
} from '../types';

export interface FileSignatureCheck {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies uploaded bytes match the claimed extension/MIME type to block
 * disguised binaries or spoofed file uploads.
 */
export function verifyFileMagicBytes(
  buffer: Uint8Array,
  extension: string
): FileSignatureCheck {
  const ext = extension.toLowerCase();
  if (buffer.length === 0) {
    return { valid: false, reason: 'Uploaded file is empty.' };
  }

  if (ext === '.pdf') {
    const header = String.fromCharCode(...buffer.slice(0, 5));
    if (header !== '%PDF-') {
      return {
        valid: false,
        reason: 'File signature does not match a valid PDF header (%PDF-).',
      };
    }
    return { valid: true };
  }

  if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
    // Reject obvious binary files containing NUL bytes in the first 4 KB
    const sampleLength = Math.min(buffer.length, 4096);
    for (let i = 0; i < sampleLength; i++) {
      if (buffer[i] === 0x00) {
        return {
          valid: false,
          reason: 'Binary content detected inside a text-based document upload.',
        };
      }
    }
    return { valid: true };
  }

  return { valid: false, reason: 'Unsupported file extension.' };
}

/**
 * Extracts factual, deterministic metadata & structural signals from PDF bytes
 * and text content (never inventing forgery claims).
 */
export function inspectDocumentForensics(params: {
  buffer: Uint8Array;
  mimeType: string;
  fullText: string;
  sha256: string;
}): {
  security: DocumentSecurityMetadata;
  observations: ConfirmedObservation[];
} {
  const observations: ConfirmedObservation[] = [];
  const security: DocumentSecurityMetadata = {
    sha256: params.sha256,
    magicBytesVerified: true,
  };

  if (params.mimeType === 'application/pdf') {
    const latin = new TextDecoder('latin1').decode(params.buffer);
    const versionMatch = latin.match(/%PDF-(\d\.\d)/);
    if (versionMatch) {
      security.pdfVersion = versionMatch[1];
    }

    const eofMatches = latin.match(/%%EOF/g);
    const eofCount = eofMatches ? eofMatches.length : 0;
    security.incrementalUpdates = Math.max(0, eofCount - 1);

    const producerMatch = latin.match(/\/Producer\s*\(([^()]{1,120})\)/);
    const creatorMatch = latin.match(/\/Creator\s*\(([^()]{1,120})\)/);
    const creationDateMatch = latin.match(/\/CreationDate\s*\(([^()]{1,64})\)/);
    const modDateMatch = latin.match(/\/ModDate\s*\(([^()]{1,64})\)/);

    if (producerMatch) security.producer = producerMatch[1].trim();
    if (creatorMatch) security.creator = creatorMatch[1].trim();

    if (security.incrementalUpdates > 0) {
      observations.push({
        category: 'PDF Structure',
        title: `Multiple PDF save revisions detected (${eofCount} EOF markers)`,
        detail: `The PDF file contains ${security.incrementalUpdates} incremental update section(s) after the initial save. Incremental saves occur during normal form filling or signing, but should be reviewed alongside content changes.`,
        severity: 'Notable',
      });
    } else {
      observations.push({
        category: 'PDF Structure',
        title: `Single-revision PDF ${security.pdfVersion ?? '1.4'} structure`,
        detail: 'No stacked incremental EOF revisions were detected in the file trailer.',
        severity: 'Info',
      });
    }

    if (creationDateMatch && modDateMatch && creationDateMatch[1] !== modDateMatch[1]) {
      observations.push({
        category: 'Metadata',
        title: 'Modification timestamp differs from creation timestamp',
        detail: `CreationDate (${creationDateMatch[1]}) differs from ModDate (${modDateMatch[1]}).`,
        severity: 'Notable',
      });
    }

    if (security.producer || security.creator) {
      observations.push({
        category: 'Metadata',
        title: 'Embedded PDF authoring metadata found',
        detail: [
          security.creator ? `Creator: ${security.creator}` : null,
          security.producer ? `Producer: ${security.producer}` : null,
        ]
          .filter(Boolean)
          .join(' · '),
        severity: 'Info',
      });
    }
  }

  // Deterministic text formatting / character checks
  const text = params.fullText;
  if (/[\u200B-\u200D\uFEFF]/.test(text)) {
    observations.push({
      category: 'Formatting',
      title: 'Zero-width or invisible Unicode characters detected',
      detail:
        'The extracted text includes invisible Unicode control characters, which can occasionally appear from copy-paste edits or obfuscation.',
      severity: 'Warning',
    });
  }

  if (/\b(blank|pending|tbd|\[insert|____+)\b/i.test(text)) {
    observations.push({
      category: 'Formatting',
      title: 'Unfilled placeholder or pending field markers found',
      detail:
        'The document text contains placeholder terms (such as "pending", "blank", or "TBD") that indicate incomplete execution or post-drafting gaps.',
      severity: 'Notable',
    });
  }

  if (/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(text) && /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}\b/i.test(text)) {
    observations.push({
      category: 'Formatting',
      title: 'Mixed date formats observed',
      detail:
        'Both numeric slash dates (MM/DD/YYYY) and long-form written dates appear in the same document.',
      severity: 'Info',
    });
  }

  return { security, observations };
}

/**
 * Compares two document text versions line-by-line to surface factual additions and removals.
 */
export function compareDocumentVersions(params: {
  currentText: string;
  baselineText: string;
  baselineId: string;
  baselineName: string;
}): VersionDiffSummary {
  const normalizeLines = (text: string) =>
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

  const currentLines = normalizeLines(params.currentText);
  const baselineLines = normalizeLines(params.baselineText);

  const baselineSet = new Set(baselineLines);
  const currentSet = new Set(currentLines);

  const addedLines = currentLines.filter((line) => !baselineSet.has(line)).slice(0, 20);
  const removedLines = baselineLines.filter((line) => !currentSet.has(line)).slice(0, 20);
  const unchangedCount = currentLines.filter((line) => baselineSet.has(line)).length;

  return {
    comparedDocumentId: params.baselineId,
    comparedDocumentName: params.baselineName,
    addedLines,
    removedLines,
    unchangedCount,
  };
}

export interface TextHighlightSegment {
  text: string;
  region?: SuspiciousRegion;
}

/**
 * Splits original document text into plain and highlighted segments without mutating
 * the source text. Only highlights exact case-insensitive matches found in the text.
 */
export function buildHighlightedTextSegments(
  sourceText: string,
  regions: SuspiciousRegion[]
): TextHighlightSegment[] {
  if (!sourceText || regions.length === 0) {
    return [{ text: sourceText }];
  }

  const lowerSource = sourceText.toLowerCase();
  const matches: Array<{ start: number; end: number; region: SuspiciousRegion }> = [];

  for (const region of regions) {
    const needle = region.excerpt.trim();
    if (needle.length < 4) continue;
    const lowerNeedle = needle.toLowerCase();
    const idx = lowerSource.indexOf(lowerNeedle);
    if (idx !== -1) {
      matches.push({ start: idx, end: idx + needle.length, region });
    }
  }

  if (matches.length === 0) {
    return [{ text: sourceText }];
  }

  matches.sort((a, b) => a.start - b.start || b.end - a.end);

  // Deduplicate overlapping ranges keeping the earliest/longest match
  const nonOverlapping: typeof matches = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start >= cursor) {
      nonOverlapping.push(match);
      cursor = match.end;
    }
  }

  const segments: TextHighlightSegment[] = [];
  let pos = 0;
  for (const match of nonOverlapping) {
    if (match.start > pos) {
      segments.push({ text: sourceText.slice(pos, match.start) });
    }
    segments.push({
      text: sourceText.slice(match.start, match.end),
      region: match.region,
    });
    pos = match.end;
  }

  if (pos < sourceText.length) {
    segments.push({ text: sourceText.slice(pos) });
  }

  return segments;
}

/**
 * Sanitizes text to WinAnsi-safe Latin characters for PDF StandardFonts so
 * PDF report generation never throws encoding errors on Unicode input.
 */
export function sanitizeForPdfStandardFont(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
