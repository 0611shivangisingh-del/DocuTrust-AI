import fs from 'fs';

fs.mkdirSync('test-samples', { recursive: true });

function buildStructuredPdf(file, options) {
  const {
    recipient,
    regId,
    program,
    issueDate,
    grade,
    recipientFont = 'F1',
    recipientSize = 20,
    recipientX = 110,
    patchOverlay = false,
    producer = 'SandboxDocEngine v2.1'
  } = options;

  let stream = '';

  // Outer double border & header accent bar (Landscape 792 x 612)
  stream += '0.15 0.25 0.45 RG 2 w 36 36 720 540 re S\n';
  stream += '0.15 0.25 0.45 RG 0.7 w 44 44 704 524 re S\n';
  stream += '0.93 0.95 0.98 rg 45 485 702 82 re f\n';

  // Diagonal watermark text
  stream += 'BT /F1 36 Tf 0.88 0.88 0.88 rg 0.866 0.5 -0.5 0.866 165 210 Tm (SAMPLE TEST ONLY - NOT OFFICIAL) Tj ET\n';

  // Header & Title
  stream += 'BT\n';
  stream += '0.12 0.22 0.42 rg /F1 18 Tf 1 0 0 1 72 530 Tm (EXAMPLE SANDBOX ACADEMY - QA TEST SUITE) Tj\n';
  stream += '0.35 0.35 0.35 rg /F2 10 Tf 1 0 0 1 72 508 Tm (Fictional Credential Layout for Software Verification Testing) Tj\n';
  stream += '0.10 0.10 0.10 rg /F1 24 Tf 1 0 0 1 72 440 Tm (CERTIFICATE OF COMPLETION) Tj\n';
  stream += '0.30 0.30 0.30 rg /F2 12 Tf 1 0 0 1 72 412 Tm (This synthetic test record certifies that) Tj\n';

  // Recipient Line (different font/alignment in altered version)
  stream += `0.05 0.05 0.05 rg /${recipientFont} ${recipientSize} Tf 1 0 0 1 ${recipientX} 375 Tm (${recipient}) Tj\n`;

  // Program & Metadata Table
  stream += '0.20 0.20 0.20 rg /F2 12 Tf 1 0 0 1 72 335 Tm (has completed the evaluation module:) Tj\n';
  stream += `0.12 0.22 0.42 rg /F1 15 Tf 1 0 0 1 72 310 Tm (${program}) Tj\n`;
  stream += `0.15 0.15 0.15 rg /F2 11 Tf 1 0 0 1 72 265 Tm (Registration ID: ${regId}    |    Issue Date: ${issueDate}    |    Result: ${grade}) Tj\n`;

  // Signature Footer
  stream += '0.25 0.25 0.25 rg /F2 10 Tf 1 0 0 1 72 115 Tm (___________________________) Tj\n';
  stream += '0.25 0.25 0.25 rg /F2 10 Tf 1 0 0 1 72 98 Tm (Authorized Test Signatory A) Tj\n';
  stream += '0.25 0.25 0.25 rg /F2 10 Tf 1 0 0 1 480 115 Tm (___________________________) Tj\n';
  stream += '0.25 0.25 0.25 rg /F2 10 Tf 1 0 0 1 480 98 Tm (QA Verification Officer B) Tj\n';
  stream += 'ET\n';

  // Simulate a whiteout patch box over the date/grade area in the altered file
  if (patchOverlay) {
    stream += '0.99 0.99 0.97 rg 330 258 390 22 re f\n';
    stream += `BT 0.05 0.05 0.05 rg /F1 12 Tf 1 0 0 1 335 264 Tm (Issue Date: ${issueDate}  |  Result: ${grade}) Tj ET\n`;
  }

  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    '6 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >> endobj',
    `7 0 obj << /Producer (${producer}) /Creator (DocuTrust-QA-Harness) >> endobj`
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = new Array();
  objs.forEach(o => {
    offsets.push(pdf.length);
    pdf += o + '\n';
  });

  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach(off => {
    pdf += String(off).padStart(10, '0') + ' 00000 n \n';
  });
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF`;

  fs.writeFileSync(file, pdf);
}

// 1. Clean baseline sample
buildStructuredPdf('test-samples/clean-sample.pdf', {
  recipient: 'ROHAN KULKARNI',
  regId: 'QA-2025-8841',
  program: 'Applied Data Engineering & Cloud Systems',
  issueDate: 'November 18, 2025',
  grade: 'First Class (84%)',
  producer: 'SandboxDocEngine v2.1'
});

// 2. Altered sample with subtle visual patch, misaligned font, impossible date, and tampered metadata
buildStructuredPdf('test-samples/altered-sample.pdf', {
  recipient: 'ROHAN KULKARNI',
  regId: 'QA-2025-8841',
  program: 'Applied Data Engineering & Cloud Systems',
  issueDate: 'February 30, 2028',
  grade: 'Distinction (99.9%)',
  recipientFont: 'F2',
  recipientSize: 23,
  recipientX: 88,
  patchOverlay: true,
  producer: 'Acrobat_PDF_Patch_Tool_Modified'
});

console.log('Generated structured clean-sample.pdf and altered-sample.pdf');
