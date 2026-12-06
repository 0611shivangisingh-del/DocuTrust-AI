import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { sanitizeForPdfStandardFont } from '../utils/forensicLogic';
import type { DocumentRecord } from '../types';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 48;
const MARGIN_TOP = 54;
const MARGIN_BOTTOM = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLOR_NAVY = rgb(23 / 255, 45 / 255, 105 / 255);
const COLOR_PURPLE = rgb(113 / 255, 101 / 255, 238 / 255);
const COLOR_INK = rgb(32 / 255, 33 / 255, 58 / 255);
const COLOR_MUTED = rgb(120 / 255, 124 / 255, 148 / 255);
const COLOR_BORDER = rgb(225 / 255, 227 / 255, 240 / 255);
const COLOR_SURFACE = rgb(247 / 255, 248 / 255, 252 / 255);
const COLOR_RED = rgb(185 / 255, 28 / 255, 28 / 255);

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizeForPdfStandardFont(text);
  if (!safe) return [];
  const paragraphs = safe.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      result.push('');
      continue;
    }

    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) result.push(current);
        // Break overly long single token (like SHA-256 hash) cleanly
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) result.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) result.push(current);
  }
  return result;
}

export async function generateDocumentReportPdf(
  doc: DocumentRecord,
  preparedFor: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`DocuTrust AI Report - ${sanitizeForPdfStandardFont(doc.name)}`);
  pdfDoc.setAuthor('DocuTrust AI');
  pdfDoc.setCreator('DocuTrust AI Document Intelligence Platform');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let cursorY = PAGE_HEIGHT - MARGIN_TOP;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      cursorY = PAGE_HEIGHT - MARGIN_TOP;
    }
  };

  const drawSectionHeading = (num: number, title: string) => {
    ensureSpace(34);
    cursorY -= 8;
    page.drawRectangle({
      x: MARGIN_X,
      y: cursorY - 4,
      width: CONTENT_WIDTH,
      height: 22,
      color: COLOR_SURFACE,
      borderColor: COLOR_BORDER,
      borderWidth: 0.75,
    });
    page.drawText(`${num}. ${sanitizeForPdfStandardFont(title)}`, {
      x: MARGIN_X + 8,
      y: cursorY + 2,
      size: 11,
      font: fontBold,
      color: COLOR_NAVY,
    });
    cursorY -= 20;
  };

  const drawParagraph = (
    text: string,
    options?: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; indent?: number }
  ) => {
    const font = options?.font ?? fontRegular;
    const size = options?.size ?? 9.5;
    const color = options?.color ?? COLOR_INK;
    const indent = options?.indent ?? 0;
    const lineHeight = size + 4;
    const lines = wrapText(text, font, size, CONTENT_WIDTH - indent);
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      if (line) {
        page.drawText(line, {
          x: MARGIN_X + indent,
          y: cursorY,
          size,
          font,
          color,
        });
      }
      cursorY -= lineHeight;
    }
    cursorY -= 3;
  };

  const drawKeyValueRow = (label: string, value: string) => {
    const labelWidth = 148;
    const valueLines = wrapText(value || 'N/A', fontRegular, 9.5, CONTENT_WIDTH - labelWidth - 8);
    const rowHeight = Math.max(16, valueLines.length * 13 + 6);
    ensureSpace(rowHeight + 2);

    page.drawText(sanitizeForPdfStandardFont(label), {
      x: MARGIN_X + 4,
      y: cursorY,
      size: 9.5,
      font: fontBold,
      color: COLOR_MUTED,
    });

    let lineY = cursorY;
    for (const vLine of valueLines) {
      page.drawText(vLine, {
        x: MARGIN_X + labelWidth,
        y: lineY,
        size: 9.5,
        font: fontRegular,
        color: COLOR_INK,
      });
      lineY -= 13;
    }

    page.drawLine({
      start: { x: MARGIN_X, y: cursorY - rowHeight + 8 },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: cursorY - rowHeight + 8 },
      thickness: 0.5,
      color: COLOR_BORDER,
    });

    cursorY -= rowHeight;
  };

  // Top Branded Banner
  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 88,
    width: PAGE_WIDTH,
    height: 88,
    color: COLOR_NAVY,
  });
  page.drawText('DocuTrust AI', {
    x: MARGIN_X,
    y: PAGE_HEIGHT - 38,
    size: 18,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText('Document Analysis, Verification & Forensic Report', {
    x: MARGIN_X,
    y: PAGE_HEIGHT - 56,
    size: 10.5,
    font: fontRegular,
    color: rgb(212 / 255, 218 / 255, 250 / 255),
  });
  page.drawText(
    `Generated: ${new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })} | Prepared for: ${sanitizeForPdfStandardFont(preparedFor)}`,
    {
      x: MARGIN_X,
      y: PAGE_HEIGHT - 74,
      size: 8.5,
      font: fontRegular,
      color: rgb(195 / 255, 203 / 255, 245 / 255),
    }
  );
  cursorY = PAGE_HEIGHT - 110;

  const legalEntry =
    doc.legalProcessing?.English ??
    (doc.legalProcessing ? Object.values(doc.legalProcessing)[0] : undefined);

  // 1. Document Information
  drawSectionHeading(1, 'Document Information');
  drawKeyValueRow('File Name', doc.name);
  drawKeyValueRow('Category', doc.category);
  drawKeyValueRow('MIME Type', doc.mimeType);
  drawKeyValueRow('File Size', `${doc.size.toLocaleString()} bytes`);
  drawKeyValueRow('Uploaded Date', new Date(doc.uploadedAt).toLocaleString('en-US'));
  if (doc.security?.sha256) {
    drawKeyValueRow('SHA-256 Checksum', doc.security.sha256);
  }
  if (doc.security?.pdfVersion) {
    drawKeyValueRow(
      'PDF Structure',
      `PDF ${doc.security.pdfVersion} (${doc.security.incrementalUpdates ?? 0} incremental revision(s))`
    );
  }

  // 2. Document Type
  drawSectionHeading(2, 'Document Type');
  const resolvedDocType =
    legalEntry?.legalDocumentType ||
    doc.analysis?.documentType ||
    doc.category;
  drawParagraph(`Identified Type: ${resolvedDocType}`, { font: fontBold });
  if (legalEntry?.jurisdictionOrContext) {
    drawParagraph(`Jurisdiction / Context: ${legalEntry.jurisdictionOrContext}`);
  }

  // 3. Extracted Key Information
  drawSectionHeading(3, 'Extracted Key Information');
  const entities = doc.analysis?.entities ?? [];
  const parties = legalEntry?.parties ?? [];
  const keyDates = legalEntry?.keyDates ?? [];
  if (entities.length === 0 && parties.length === 0 && keyDates.length === 0) {
    drawParagraph(
      'AI Analysis and Legal Document Processing have not been executed yet for this file. Run those modules to populate structured entities, parties, and key dates.',
      { color: COLOR_MUTED }
    );
  } else {
    for (const party of parties) {
      drawKeyValueRow(`Party (${party.role})`, party.name);
    }
    for (const dateEntry of keyDates) {
      drawKeyValueRow(dateEntry.label, `${dateEntry.date} - ${dateEntry.significance}`);
    }
    for (const entity of entities) {
      drawKeyValueRow(entity.label, entity.value);
    }
  }

  // 4. AI Analysis Summary
  drawSectionHeading(4, 'AI Analysis Summary');
  if (doc.analysis) {
    drawParagraph(doc.analysis.summary);
    if (doc.analysis.keyFindings.length > 0) {
      drawParagraph('Key Findings:', { font: fontBold, color: COLOR_NAVY });
      doc.analysis.keyFindings.forEach((finding, i) => {
        drawParagraph(`${i + 1}. ${finding}`, { indent: 10 });
      });
    }
  } else {
    drawParagraph(
      'AI Document Analysis has not been run yet for this document.',
      { color: COLOR_MUTED }
    );
  }

  // 5. Important Legal Clauses
  drawSectionHeading(5, 'Important Legal Clauses');
  if (legalEntry && legalEntry.importantClauses.length > 0) {
    for (const clause of legalEntry.importantClauses) {
      drawParagraph(
        `${clause.section} - ${clause.title} [${clause.riskLevel} Risk]`,
        { font: fontBold, color: COLOR_NAVY }
      );
      if (clause.originalExcerpt) {
        drawParagraph(`Excerpt: "${clause.originalExcerpt}"`, {
          indent: 10,
          color: COLOR_MUTED,
        });
      }
      drawParagraph(`Explanation: ${clause.plainExplanation}`, { indent: 10 });
    }
  } else {
    drawParagraph(
      'Legal Document Processing has not been executed yet for this document.',
      { color: COLOR_MUTED }
    );
  }

  // 6. Verification Results
  drawSectionHeading(6, 'Verification Results');
  if (doc.verification) {
    drawParagraph(`Overall Status: ${doc.verification.overallStatus}`, {
      font: fontBold,
      color: COLOR_PURPLE,
    });
    drawParagraph(doc.verification.summary);
    for (const check of doc.verification.checks) {
      drawParagraph(`[${check.status}] ${check.criterion}: ${check.detail}`, {
        indent: 10,
      });
    }
    if (doc.verification.missingElements.length > 0) {
      drawParagraph('Missing Elements:', { font: fontBold });
      for (const missing of doc.verification.missingElements) {
        drawParagraph(`* ${missing}`, { indent: 10 });
      }
    }
  } else {
    drawParagraph(
      'Document Verification has not been run yet for this document.',
      { color: COLOR_MUTED }
    );
  }

  // 7. Suspicious Modifications
  drawSectionHeading(7, 'Suspicious Modifications');
  if (doc.modificationReport) {
    drawParagraph(
      `Overall Review Priority: ${doc.modificationReport.overallRiskLevel}`,
      { font: fontBold, color: COLOR_NAVY }
    );
    drawParagraph(doc.modificationReport.summary);

    if (doc.modificationReport.confirmedObservations.length > 0) {
      drawParagraph('Confirmed Structural & Metadata Observations (Factual):', {
        font: fontBold,
      });
      for (const obs of doc.modificationReport.confirmedObservations) {
        drawParagraph(`[${obs.category} / ${obs.severity}] ${obs.title}: ${obs.detail}`, {
          indent: 10,
        });
      }
    }

    if (doc.modificationReport.versionComparison) {
      const vc = doc.modificationReport.versionComparison;
      drawParagraph(
        `Version Comparison vs "${vc.comparedDocumentName}": ${vc.addedLines.length} added line(s), ${vc.removedLines.length} removed line(s), ${vc.unchangedCount} unchanged line(s).`,
        { indent: 10 }
      );
    }
  } else {
    drawParagraph(
      'Suspicious Modification Detection has not been run yet for this document.',
      { color: COLOR_MUTED }
    );
  }

  // 8. Highlighted Suspicious Regions
  drawSectionHeading(8, 'Highlighted Suspicious Regions');
  if (doc.modificationReport && doc.modificationReport.suspiciousRegions.length > 0) {
    doc.modificationReport.suspiciousRegions.forEach((region, idx) => {
      drawParagraph(
        `Region ${idx + 1} [${region.category} | Confidence: ${region.confidence}${
          region.pageHint ? ` | Page ${region.pageHint}` : ''
        }]`,
        { font: fontBold, color: COLOR_RED }
      );
      drawParagraph(`Highlighted Text: "${region.excerpt}"`, { indent: 10 });
      drawParagraph(`Reason: ${region.reason}`, { indent: 10, color: COLOR_MUTED });
    });
  } else if (doc.modificationReport) {
    drawParagraph('No suspicious text regions were flagged during the modification check.');
  } else {
    drawParagraph(
      'No highlighted suspicious regions available until Suspicious Modification Detection is executed.',
      { color: COLOR_MUTED }
    );
  }

  // 9. Recommendations and Observations
  drawSectionHeading(9, 'Recommendations and Observations');
  const recommendations = [
    ...(doc.analysis?.recommendations ?? []),
    ...(doc.verification?.complianceNotes ?? []),
  ];
  if (recommendations.length > 0) {
    recommendations.forEach((rec, i) => {
      drawParagraph(`${i + 1}. ${rec}`, { indent: 10 });
    });
  } else {
    drawParagraph(
      'Run AI Analysis or Document Verification to generate tailored recommendations for this document.',
      { color: COLOR_MUTED }
    );
  }

  // 10. Disclaimer
  drawSectionHeading(10, 'Disclaimer');
  drawParagraph(
    'This report was generated by DocuTrust AI using automated metadata inspection and Google Gemini language models. Confirmed structural observations reflect factual file properties, whereas AI-generated summaries, legal explanations, and suspicious modification flags are probabilistic informational aids only. They do not constitute legal advice, forensic certification, or definitive proof of forgery or authenticity. Always consult a qualified legal or forensic professional before making binding decisions.',
    { size: 8.8, color: COLOR_MUTED }
  );

  // Add page numbers to every page
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `DocuTrust AI Report  |  Page ${idx + 1} of ${pages.length}`,
      {
        x: MARGIN_X,
        y: 26,
        size: 8,
        font: fontRegular,
        color: COLOR_MUTED,
      }
    );
  });

  return pdfDoc.save();
}
