import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { GoogleGenAI, Type } from '@google/genai';
import {
  DOCUMENT_CATEGORIES,
  SIMPLIFY_LANGUAGES,
  type AnalysisResult,
  type AppLanguage,
  type ChatMessage,
  type ChatReference,
  type DocumentCategory,
  type DocumentRecord,
  type LegalProcessingResult,
  type ModificationDetectionResult,
  type SimplificationResult,
  type SuspiciousRegion,
  type VerificationResult,
} from './src/types';
import {
  compareDocumentVersions,
  inspectDocumentForensics,
  verifyFileMagicBytes,
} from './src/utils/forensicLogic';
import { generateDocumentReportPdf } from './src/server/reportPdfGenerator';

const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const UPLOADS_DIR = path.resolve(process.cwd(), '.data', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: string;
  passwordSalt: string;
  passwordHash: string;
}

interface StoredDocument extends DocumentRecord {
  userId: string;
  storageFileName: string;
  fullText: string;
}

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

const usersByEmail = new Map<string, StoredUser>();
const usersById = new Map<string, StoredUser>();
const documentsById = new Map<string, StoredDocument>();
const chatHistoryByUserDoc = new Map<string, ChatMessage[]>();

function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function getChatKey(userId: string, docId: string): string {
  return `${userId}:${docId}`;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const resolvedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, resolvedSalt, 64).toString('hex');
  return { salt: resolvedSalt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signToken(user: StoredUser): string {
  return jwt.sign(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

function sanitizeFilenameForHeader(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'document';
}

function resolveSafeUploadPath(storageFileName: string): string {
  const resolved = path.resolve(UPLOADS_DIR, path.basename(storageFileName));
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid file path');
  }
  return resolved;
}

/**
 * Builds a valid single-page PDF 1.4 document with Helvetica text so PDF.js
 * can render seeded sample documents accurately in the browser preview modal.
 */
function buildMinimalPdfBuffer(title: string, lines: string[]): Buffer {
  const escapePdfText = (input: string) =>
    input
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ');

  const commands: string[] = [
    'BT',
    '/F1 16 Tf',
    '54 745 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 10 Tf',
    '0 -24 Td',
  ];

  for (const line of lines.slice(0, 42)) {
    commands.push(`(${escapePdfText(line.slice(0, 88))}) Tj`);
    commands.push('0 -15 Td');
  }
  commands.push('ET');

  const streamContent = commands.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

function seedDemoWorkspace(): StoredUser {
  const demoEmail = 'elena.vance@docutrust.ai';
  const existing = usersByEmail.get(demoEmail);
  if (existing) return existing;

  const { salt, hash } = hashPassword(crypto.randomBytes(24).toString('hex'));
  const demoUser: StoredUser = {
    id: 'user-demo-elena',
    name: 'Elena Vance',
    email: demoEmail,
    role: 'Legal Operations Lead',
    passwordSalt: salt,
    passwordHash: hash,
  };
  usersByEmail.set(demoEmail, demoUser);
  usersById.set(demoUser.id, demoUser);

  const seedSpecs: Array<{
    id: string;
    name: string;
    mimeType: string;
    category: DocumentCategory;
    uploadedAt: string;
    title: string;
    lines: string[];
  }> = [
    {
      id: 'seed-msa-2026',
      name: 'Master_Services_Agreement_2026.pdf',
      mimeType: 'application/pdf',
      category: 'Legal Document',
      uploadedAt: '2026-12-03T14:20:00.000Z',
      title: 'MASTER SERVICES AGREEMENT (MSA-2026-041)',
      lines: [
        'Effective Date: January 15, 2026',
        'Parties: Meridian Cloud Systems Inc. ("Provider") and Horizon Biotech LLC ("Client").',
        '',
        '1. Scope of Services: Provider shall deliver enterprise document analytics and',
        '   managed API hosting as specified in mutually signed Statements of Work.',
        '2. Fees & Payment Terms: Annual subscription fee of $84,000 USD payable within',
        '   thirty (30) calendar days of invoice date. Late balances accrue 1.5% monthly interest.',
        '3. Auto-Renewal: Agreement automatically renews for successive 12-month terms',
        '   unless either party delivers written notice at least 60 days prior to expiration.',
        '4. Liability Cap: Aggregate liability is capped at fees paid during the preceding',
        '   twelve (12) months, excluding confidentiality breaches and IP indemnification.',
        '5. Confidentiality & Data Security: Provider maintains SOC 2 Type II controls,',
        '   AES-256 encryption at rest, and notifies Client within 48 hours of any breach.',
        '6. Governing Law: State of Delaware, United States.',
        'Signature Block: Pending Client Countersignature (Date field blank).',
      ],
    },
    {
      id: 'seed-dpa-compliance',
      name: 'Data_Processing_Addendum_GDPR.pdf',
      mimeType: 'application/pdf',
      category: 'Compliance & Policy',
      uploadedAt: '2026-12-02T11:05:00.000Z',
      title: 'DATA PROCESSING ADDENDUM — GDPR & CCPA',
      lines: [
        'Document Reference: DPA-EU-2026-Rev3',
        'Controller: Horizon Biotech LLC | Processor: Meridian Cloud Systems Inc.',
        '',
        '1. Processing Purpose: Personal data is processed solely to provide contracted',
        '   document storage, OCR extraction, and compliance reporting services.',
        '2. Sub-processors: Processor maintains a public list of approved sub-processors',
        '   and provides 30 days advance notice before onboarding new sub-processors.',
        '3. International Transfers: Governed by the 2021 EU Standard Contractual Clauses',
        '   (Module Two: Controller to Processor).',
        '4. Data Retention & Deletion: Upon contract termination, Processor deletes or',
        '   returns all customer personal data within 30 calendar days and certifies erasure.',
        '5. Security Audits: Controller may request annual third-party penetration test',
        '   summaries and SOC 2 reports once per calendar year.',
      ],
    },
    {
      id: 'seed-q4-invoice',
      name: 'Q4_Enterprise_Renewal_Invoice.pdf',
      mimeType: 'application/pdf',
      category: 'Financial & Billing',
      uploadedAt: '2026-12-01T09:30:00.000Z',
      title: 'INVOICE #INV-2026-9042 — ENTERPRISE RENEWAL',
      lines: [
        'Issue Date: December 1, 2026 | Due Date: December 31, 2026 (Net 30)',
        'Bill To: Horizon Biotech LLC, 410 Harbor Way, Boston, MA 02110',
        'Vendor: Meridian Cloud Systems Inc. | Tax ID: 84-2910443',
        '',
        'Line Items:',
        '  - DocuTrust Enterprise Seat License (60 users @ $95/mo x 12):   $68,400.00',
        '  - Dedicated Audit Archive & Compliance Vault (Annual):          $12,000.00',
        '  - Priority SLA & Dedicated Solutions Architect:                  $3,600.00',
        '',
        'Subtotal: $84,000.00',
        'Estimated Tax (0% — SaaS Exemption Certificate on File):               $0.00',
        'Total Amount Due: $84,000.00 USD',
        '',
        'Remittance Note: Reference PO #HB-2026-119 on wire transfer.',
      ],
    },
    {
      id: 'seed-lease-summary',
      name: 'Office_Lease_Addendum_Suite400.txt',
      mimeType: 'text/plain',
      category: 'Legal Document',
      uploadedAt: '2026-11-28T16:45:00.000Z',
      title: 'COMMERCIAL OFFICE LEASE ADDENDUM — SUITE 400',
      lines: [
        'Landlord: Bayside Commercial Properties LLC',
        'Tenant: Horizon Biotech LLC',
        'Premises: 410 Harbor Way, Suite 400, Boston, MA (6,800 sq ft)',
        '',
        'Key Clauses:',
        '1. Extended Term: 36 months beginning March 1, 2026 through February 28, 2029.',
        '2. Base Rent: $28,900/month with a fixed 3.0% annual escalation each March.',
        '3. Security Deposit: Additional $14,450 deposit due upon execution.',
        '4. Subleasing: Requires prior written consent from Landlord, not unreasonably withheld.',
        '5. Early Termination Option: Tenant may terminate after Month 24 with 120 days',
        '   written notice and a termination fee equal to two (2) months of then-current rent.',
      ],
    },
  ];

  for (const spec of seedSpecs) {
    const fullText = `${spec.title}\n\n${spec.lines.join('\n')}`;
    const storageFileName = `${spec.id}${spec.mimeType === 'application/pdf' ? '.pdf' : '.txt'}`;
    const filePath = resolveSafeUploadPath(storageFileName);
    const buffer =
      spec.mimeType === 'application/pdf'
        ? buildMinimalPdfBuffer(spec.title, spec.lines)
        : Buffer.from(fullText, 'utf8');
    fs.writeFileSync(filePath, buffer);

    const sha256 = computeSha256(buffer);
    const { security } = inspectDocumentForensics({
      buffer,
      mimeType: spec.mimeType,
      fullText,
      sha256,
    });

    documentsById.set(spec.id, {
      id: spec.id,
      userId: demoUser.id,
      name: spec.name,
      mimeType: spec.mimeType,
      size: buffer.length,
      category: spec.category,
      uploadedAt: spec.uploadedAt,
      textPreview: fullText.slice(0, 320),
      security,
      storageFileName,
      fullText,
    });
  }

  return demoUser;
}

seedDemoWorkspace();

function serializeDocument(doc: StoredDocument): DocumentRecord {
  return {
    id: doc.id,
    name: doc.name,
    mimeType: doc.mimeType,
    size: doc.size,
    category: doc.category,
    uploadedAt: doc.uploadedAt,
    textPreview: doc.textPreview,
    security: doc.security,
    analysis: doc.analysis,
    verification: doc.verification,
    simplifications: doc.simplifications,
    modificationReport: doc.modificationReport,
    legalProcessing: doc.legalProcessing,
  };
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add a valid Gemini API key in Settings > Secrets to run AI document workflows.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildDocumentPromptParts(doc: StoredDocument, instruction: string) {
  const filePath = resolveSafeUploadPath(doc.storageFileName);
  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (doc.mimeType === 'application/pdf' && fs.existsSync(filePath)) {
    const fileBuffer = fs.readFileSync(filePath);
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: fileBuffer.toString('base64'),
      },
    });
    if (doc.fullText.trim()) {
      parts.push({
        text: `Extracted text reference for "${doc.name}":\n${doc.fullText.slice(0, 20000)}`,
      });
    }
  } else {
    parts.push({
      text: `Document Title: ${doc.name}\nCategory: ${doc.category}\n\nDocument Content:\n${doc.fullText.slice(0, 30000)}`,
    });
  }

  parts.push({ text: instruction });
  return { parts };
}

function extractReadableTextFromBuffer(buffer: Buffer, mimeType: string): string {
  if (mimeType.startsWith('text/') || mimeType === 'application/json') {
    return buffer.toString('utf8').trim();
  }
  // Lightweight printable string fallback for PDFs if client text extraction wasn't sent
  const raw = buffer.toString('latin1');
  const matches = raw.match(/\(([^()\\]{3,160})\)/g);
  if (!matches) return '';
  return matches
    .map((m) => m.slice(1, -1))
    .filter((s) => /[a-zA-Z]{2,}/.test(s))
    .join(' ')
    .slice(0, 12000);
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, JWT_SECRET) as {
      sub: string;
      name: string;
      email: string;
      role: string;
    };
    const user = usersById.get(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Auth routes
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (usersByEmail.has(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newUser: StoredUser = {
      id: `user-${crypto.randomUUID()}`,
      name,
      email,
      role: 'Document Manager',
      passwordSalt: salt,
      passwordHash: hash,
    };
    usersByEmail.set(email, newUser);
    usersById.set(newUser.id, newUser);

    const token = signToken(newUser);
    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
      },
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = usersByEmail.get(email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  });

  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    const demoUser = seedDemoWorkspace();
    const token = signToken(demoUser);
    res.json({
      token,
      user: {
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        role: demoUser.role,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  // Document routes
  app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const docs = Array.from(documentsById.values())
      .filter((doc) => doc.userId === userId)
      .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
      .map(serializeDocument);
    res.json({ documents: docs });
  });

  app.post(
    '/api/documents/upload',
    requireAuth,
    upload.single('file'),
    (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No document file received.' });
        return;
      }

      const originalName = path.basename(file.originalname || 'document.txt').trim();
      const ext = path.extname(originalName).toLowerCase();
      const allowedExts = ['.pdf', '.txt', '.md', '.csv', '.json'];
      if (!allowedExts.includes(ext)) {
        res.status(400).json({
          error: 'Unsupported file format. Please upload PDF, TXT, MD, CSV, or JSON files.',
        });
        return;
      }

      const signatureCheck = verifyFileMagicBytes(file.buffer, ext);
      if (!signatureCheck.valid) {
        res.status(400).json({
          error: signatureCheck.reason ?? 'File content failed signature validation.',
        });
        return;
      }

      const rawCategory = typeof req.body?.category === 'string' ? req.body.category : 'General';
      const category: DocumentCategory = (DOCUMENT_CATEGORIES as readonly string[]).includes(
        rawCategory
      )
        ? (rawCategory as DocumentCategory)
        : 'General';

      const id = `doc-${crypto.randomUUID()}`;
      const storageFileName = `${id}${ext}`;
      const filePath = resolveSafeUploadPath(storageFileName);
      fs.writeFileSync(filePath, file.buffer);

      const clientExtractedText =
        typeof req.body?.extractedText === 'string' ? req.body.extractedText.trim() : '';
      const resolvedMimeType =
        ext === '.pdf'
          ? 'application/pdf'
          : ext === '.csv'
            ? 'text/csv'
            : ext === '.json'
              ? 'application/json'
              : ext === '.md'
                ? 'text/markdown'
                : 'text/plain';
      const fullText =
        clientExtractedText || extractReadableTextFromBuffer(file.buffer, resolvedMimeType);
      const sha256 = computeSha256(file.buffer);
      const { security } = inspectDocumentForensics({
        buffer: file.buffer,
        mimeType: resolvedMimeType,
        fullText,
        sha256,
      });

      const stored: StoredDocument = {
        id,
        userId: req.user!.id,
        name: originalName,
        mimeType: resolvedMimeType,
        size: file.size,
        category,
        uploadedAt: new Date().toISOString(),
        textPreview: fullText.slice(0, 320) || 'Binary PDF document ready for preview and AI inspection.',
        security,
        storageFileName,
        fullText,
      };

      documentsById.set(id, stored);
      res.status(201).json({ document: serializeDocument(stored) });
    }
  );

  app.patch('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const doc = documentsById.get(req.params.id);
    if (!doc || doc.userId !== req.user!.id) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const category = typeof req.body?.category === 'string' ? req.body.category : '';
    if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(category)) {
      res.status(400).json({ error: 'Invalid document category.' });
      return;
    }

    doc.category = category as DocumentCategory;
    res.json({ document: serializeDocument(doc) });
  });

  app.delete('/api/documents/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const doc = documentsById.get(req.params.id);
    if (!doc || doc.userId !== req.user!.id) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    documentsById.delete(doc.id);
    chatHistoryByUserDoc.delete(getChatKey(req.user!.id, doc.id));
    try {
      const filePath = resolveSafeUploadPath(doc.storageFileName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // File may already be removed
    }

    res.json({ deletedId: doc.id });
  });

  app.get('/api/documents/:id/file', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const doc = documentsById.get(req.params.id);
    if (!doc || doc.userId !== req.user!.id) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const filePath = resolveSafeUploadPath(doc.storageFileName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Document file is missing on server.' });
      return;
    }

    const isDownload = req.query.download === '1';
    const safeName = sanitizeFilenameForHeader(doc.name);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${safeName}"`
    );
    fs.createReadStream(filePath).pipe(res);
  });

  function extractFriendlyAiError(err: unknown, fallback: string): string {
    if (!(err instanceof Error) || !err.message) return fallback;
    const raw = err.message.trim();
    if (raw.startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
        const extracted = parsed.error?.message || parsed.message;
        if (extracted && typeof extracted === 'string') {
          return extracted;
        }
      } catch {
        // Fall through to raw message
      }
    }
    return raw;
  }

  // AI Document Analysis
  app.post(
    '/api/documents/:id/analyze',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      try {
        const ai = getGeminiClient();
        const contents = buildDocumentPromptParts(
          doc,
          `Analyze this "${doc.category}" document thoroughly for a professional reader. Tailor extraction to its document type (for example: subjects, grades, GPA, and institution for a Marks Card; recipient, issuer, credential ID, and validity for a Certificate; account holder, statement period, opening/closing balance, and notable transactions for a Bank Statement; parties, obligations, dates, and liability clauses for a Legal Document). Provide an executive summary, identify the document type, extract 4-6 key findings, list key entities, identify potential risks or anomalies with severity levels (High, Medium, Low), and provide 3-5 concrete recommendations.`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction:
              'You are DocuTrust AI, an enterprise document intelligence analyst. Be accurate, grounded strictly in the provided document, and concise.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                documentType: { type: Type.STRING },
                keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
                entities: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      value: { type: Type.STRING },
                    },
                    required: ['label', 'value'],
                  },
                },
                risks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                    },
                    required: ['title', 'severity', 'explanation'],
                  },
                },
                recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'summary',
                'documentType',
                'keyFindings',
                'entities',
                'risks',
                'recommendations',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
          AnalysisResult,
          'analyzedAt'
        >;
        const normalizedRisks = (parsed.risks ?? []).map((r) => ({
          title: r.title,
          severity: (['High', 'Medium', 'Low'].includes(r.severity)
            ? r.severity
            : 'Medium') as 'High' | 'Medium' | 'Low',
          explanation: r.explanation,
        }));

        const analysis: AnalysisResult = {
          summary: parsed.summary || 'Analysis completed.',
          documentType: parsed.documentType || doc.category,
          keyFindings: parsed.keyFindings ?? [],
          entities: parsed.entities ?? [],
          risks: normalizedRisks,
          recommendations: parsed.recommendations ?? [],
          analyzedAt: new Date().toISOString(),
        };

        doc.analysis = analysis;
        res.json({ analysis, document: serializeDocument(doc) });
      } catch (err) {
        res
          .status(502)
          .json({ error: extractFriendlyAiError(err, 'Unable to complete AI document analysis.') });
      }
    }
  );

  // Document Verification
  app.post(
    '/api/documents/:id/verify',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      try {
        const ai = getGeminiClient();
        const contents = buildDocumentPromptParts(
          doc,
          `Verify this "${doc.category}" document for internal consistency, completeness, required signatures/stamps/dates, mathematical accuracy, and compliance readiness appropriate to a ${doc.category}. Classify overallStatus strictly as one of: "Verified", "Review Recommended", or "Attention Required". Provide 4-6 structured verification checks (each with status "Passed", "Needs Review", or "Issue Found"), list any missing elements, and provide compliance notes.`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction:
              'You are DocuTrust AI, a document verification auditor. Report only evidence grounded in the provided document.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallStatus: { type: Type.STRING },
                summary: { type: Type.STRING },
                checks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      criterion: { type: Type.STRING },
                      status: { type: Type.STRING },
                      detail: { type: Type.STRING },
                    },
                    required: ['criterion', 'status', 'detail'],
                  },
                },
                missingElements: { type: Type.ARRAY, items: { type: Type.STRING } },
                complianceNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'overallStatus',
                'summary',
                'checks',
                'missingElements',
                'complianceNotes',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
          VerificationResult,
          'verifiedAt'
        >;

        const overallStatus: VerificationResult['overallStatus'] =
          parsed.overallStatus === 'Verified' ||
          parsed.overallStatus === 'Review Recommended' ||
          parsed.overallStatus === 'Attention Required'
            ? parsed.overallStatus
            : 'Review Recommended';

        const checks = (parsed.checks ?? []).map((c) => ({
          criterion: c.criterion,
          status: (['Passed', 'Needs Review', 'Issue Found'].includes(c.status)
            ? c.status
            : 'Needs Review') as 'Passed' | 'Needs Review' | 'Issue Found',
          detail: c.detail,
        }));

        const verification: VerificationResult = {
          overallStatus,
          summary: parsed.summary || 'Verification review completed.',
          checks,
          missingElements: parsed.missingElements ?? [],
          complianceNotes: parsed.complianceNotes ?? [],
          verifiedAt: new Date().toISOString(),
        };

        doc.verification = verification;
        res.json({ verification, document: serializeDocument(doc) });
      } catch (err) {
        res
          .status(502)
          .json({ error: extractFriendlyAiError(err, 'Unable to complete document verification.') });
      }
    }
  );

  // Simplify Documents (with Language Selection)
  app.post(
    '/api/documents/:id/simplify',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const rawLanguage =
        typeof req.body?.language === 'string' ? req.body.language.trim() : 'English';
      const language = (SIMPLIFY_LANGUAGES as readonly string[]).includes(rawLanguage)
        ? rawLanguage
        : 'English';

      try {
        const ai = getGeminiClient();
        const contents = buildDocumentPromptParts(
          doc,
          `Rewrite and simplify this document in clear, everyday ${language} so a non-specialist can understand every obligation and deadline immediately. Provide: a plain-language summary in ${language}, 4-6 easy-to-read key takeaways in ${language}, a glossary of 3-5 complex terms explained simply in ${language}, and concrete action items the reader should take in ${language}.`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction: `You are DocuTrust AI, a plain-language document translator and simplifier. Write ALL output values strictly in ${language}, preserving factual accuracy while removing jargon.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                readingLevel: { type: Type.STRING },
                plainSummary: { type: Type.STRING },
                keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                glossary: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      term: { type: Type.STRING },
                      meaning: { type: Type.STRING },
                    },
                    required: ['term', 'meaning'],
                  },
                },
                actionItems: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['readingLevel', 'plainSummary', 'keyPoints', 'glossary', 'actionItems'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
          SimplificationResult,
          'language' | 'simplifiedAt'
        >;

        const simplification: SimplificationResult = {
          language,
          readingLevel: parsed.readingLevel || 'Plain language',
          plainSummary: parsed.plainSummary || 'Simplification completed.',
          keyPoints: parsed.keyPoints ?? [],
          glossary: parsed.glossary ?? [],
          actionItems: parsed.actionItems ?? [],
          simplifiedAt: new Date().toISOString(),
        };

        doc.simplifications = {
          ...(doc.simplifications ?? {}),
          [language]: simplification,
        };

        res.json({ simplification, document: serializeDocument(doc) });
      } catch (err) {
        res
          .status(502)
          .json({ error: extractFriendlyAiError(err, 'Unable to simplify document.') });
      }
    }
  );

  // MODULE 1 & 2: Suspicious Modification Detection (+ Red Highlighting Regions)
  app.post(
    '/api/documents/:id/detect-modifications',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const filePath = resolveSafeUploadPath(doc.storageFileName);
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Document file is unavailable on server.' });
        return;
      }

      const fileBuffer = fs.readFileSync(filePath);
      const sha256 = doc.security?.sha256 ?? computeSha256(fileBuffer);
      const { security, observations } = inspectDocumentForensics({
        buffer: fileBuffer,
        mimeType: doc.mimeType,
        fullText: doc.fullText,
        sha256,
      });
      doc.security = security;

      // Optional version comparison (strictly verifying ownership of baseline document too)
      const compareDocumentId =
        typeof req.body?.compareDocumentId === 'string'
          ? req.body.compareDocumentId.trim()
          : '';
      let versionComparison: ModificationDetectionResult['versionComparison'];
      if (compareDocumentId && compareDocumentId !== doc.id) {
        const baselineDoc = documentsById.get(compareDocumentId);
        if (!baselineDoc || baselineDoc.userId !== req.user!.id) {
          res.status(404).json({ error: 'Comparison baseline document not found.' });
          return;
        }
        versionComparison = compareDocumentVersions({
          currentText: doc.fullText,
          baselineText: baselineDoc.fullText,
          baselineId: baselineDoc.id,
          baselineName: baselineDoc.name,
        });
        observations.push({
          category: 'Version Diff',
          title: `Compared against "${baselineDoc.name}"`,
          detail: `${versionComparison.addedLines.length} line(s) added or changed, ${versionComparison.removedLines.length} line(s) removed, and ${versionComparison.unchangedCount} line(s) unchanged.`,
          severity:
            versionComparison.addedLines.length > 0 || versionComparison.removedLines.length > 0
              ? 'Notable'
              : 'Info',
        });
      }

      try {
        const ai = getGeminiClient();
        const diffContext = versionComparison
          ? `\n\nVersion Comparison vs "${versionComparison.comparedDocumentName}":\nAdded/Changed lines:\n${versionComparison.addedLines.slice(0, 12).join('\n') || 'None'}\nRemoved lines:\n${versionComparison.removedLines.slice(0, 12).join('\n') || 'None'}`
          : '';

        const contents = buildDocumentPromptParts(
          doc,
          `Inspect this "${doc.category}" document for potentially suspicious modifications, unusual inconsistencies, missing execution details, contradictory figures/dates, or awkward text alterations.${diffContext}

IMPORTANT RULES:
- Distinguish factual observations from AI suspicions; never claim definitive proof of forgery.
- For each suspiciousRegion, copy a SHORT, EXACT verbatim phrase (5 to 14 words) straight from the document text into "excerpt" so the viewer can highlight that exact text on the original document.
- Return 2 to 6 suspiciousRegions when genuine review items exist (or an empty array if nothing appears unusual).
- Set overallRiskLevel strictly to "Low", "Moderate", or "Elevated".
- Set each region's confidence strictly to "Low", "Medium", or "High" and category strictly to "Content Inconsistency", "Formatting Anomaly", "Potential Alteration", or "Missing Context".`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction:
              'You are DocuTrust AI, an objective document anomaly reviewer. Highlight potential inconsistencies or suspicious edits cautiously without claiming definitive forensic proof of forgery.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallRiskLevel: { type: Type.STRING },
                summary: { type: Type.STRING },
                suspiciousRegions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      excerpt: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      confidence: { type: Type.STRING },
                      pageHint: { type: Type.INTEGER },
                      category: { type: Type.STRING },
                    },
                    required: ['excerpt', 'reason', 'confidence', 'category'],
                  },
                },
              },
              required: ['overallRiskLevel', 'summary', 'suspiciousRegions'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          overallRiskLevel?: string;
          summary?: string;
          suspiciousRegions?: Array<{
            excerpt: string;
            reason: string;
            confidence: string;
            pageHint?: number;
            category: string;
          }>;
        };

        const overallRiskLevel: ModificationDetectionResult['overallRiskLevel'] =
          parsed.overallRiskLevel === 'Low' ||
          parsed.overallRiskLevel === 'Moderate' ||
          parsed.overallRiskLevel === 'Elevated'
            ? parsed.overallRiskLevel
            : 'Moderate';

        const suspiciousRegions: SuspiciousRegion[] = (parsed.suspiciousRegions ?? [])
          .filter((r) => typeof r.excerpt === 'string' && r.excerpt.trim().length > 0)
          .map((r, idx) => ({
            id: `region-${idx + 1}`,
            excerpt: r.excerpt.trim(),
            reason: r.reason.trim(),
            confidence: (['Low', 'Medium', 'High'].includes(r.confidence)
              ? r.confidence
              : 'Medium') as 'Low' | 'Medium' | 'High',
            pageHint:
              typeof r.pageHint === 'number' && r.pageHint >= 1 ? r.pageHint : 1,
            category: ([
              'Content Inconsistency',
              'Formatting Anomaly',
              'Potential Alteration',
              'Missing Context',
            ].includes(r.category)
              ? r.category
              : 'Content Inconsistency') as SuspiciousRegion['category'],
          }));

        const report: ModificationDetectionResult = {
          overallRiskLevel,
          summary:
            parsed.summary?.trim() ||
            'Automated metadata inspection and AI content review completed.',
          confirmedObservations: observations,
          suspiciousRegions,
          versionComparison,
          disclaimer:
            'Confirmed observations reflect factual file metadata and structural checks. AI-flagged regions represent probabilistic review indicators and cannot definitively establish forgery or tampering from appearance alone.',
          analyzedAt: new Date().toISOString(),
        };

        doc.modificationReport = report;
        res.json({ report, document: serializeDocument(doc) });
      } catch (err) {
        res.status(502).json({
          error: extractFriendlyAiError(
            err,
            'Unable to complete suspicious modification detection.'
          ),
        });
      }
    }
  );

  // MODULE 3: Legal Document Processing (with English & Hindi support)
  app.post(
    '/api/documents/:id/legal-process',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const language: AppLanguage = req.body?.language === 'Hindi' ? 'Hindi' : 'English';

      try {
        const ai = getGeminiClient();
        const contents = buildDocumentPromptParts(
          doc,
          `Perform structured legal document processing on this uploaded document.
Target explanation language: ${language}.
1. Identify the specific legalDocumentType (e.g., Master Services Agreement, Lease Addendum, Affidavit, Legal Notice, Data Processing Addendum, Legal Certificate, etc.).
2. Identify jurisdictionOrContext if mentioned (or state "Not explicitly specified in document").
3. Write simplifiedOverview in ${language} explaining the document clearly without changing legal meaning.
4. Extract parties (name and role), keyDates (label, date, significance in ${language}), and obligations (party, obligation in ${language}, deadline).
5. Extract 3 to 6 importantClauses: keep "originalExcerpt" strictly verbatim in the document's original language (preserving legal terms), and write "plainExplanation" in clear ${language}. Set riskLevel to "Low", "Medium", or "High".
6. Extract important termsAndConditions in ${language}.`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction: `You are DocuTrust AI, an informational legal document analyst. Always keep "originalExcerpt" verbatim in the source document language while writing explanations in ${language} without distorting legal terms.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                legalDocumentType: { type: Type.STRING },
                jurisdictionOrContext: { type: Type.STRING },
                simplifiedOverview: { type: Type.STRING },
                parties: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      role: { type: Type.STRING },
                    },
                    required: ['name', 'role'],
                  },
                },
                keyDates: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      date: { type: Type.STRING },
                      significance: { type: Type.STRING },
                    },
                    required: ['label', 'date', 'significance'],
                  },
                },
                obligations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      party: { type: Type.STRING },
                      obligation: { type: Type.STRING },
                      deadline: { type: Type.STRING },
                    },
                    required: ['party', 'obligation', 'deadline'],
                  },
                },
                importantClauses: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      section: { type: Type.STRING },
                      title: { type: Type.STRING },
                      originalExcerpt: { type: Type.STRING },
                      plainExplanation: { type: Type.STRING },
                      riskLevel: { type: Type.STRING },
                    },
                    required: [
                      'section',
                      'title',
                      'originalExcerpt',
                      'plainExplanation',
                      'riskLevel',
                    ],
                  },
                },
                termsAndConditions: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'legalDocumentType',
                'jurisdictionOrContext',
                'simplifiedOverview',
                'parties',
                'keyDates',
                'obligations',
                'importantClauses',
                'termsAndConditions',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
          LegalProcessingResult,
          'language' | 'disclaimer' | 'processedAt'
        >;

        const legalResult: LegalProcessingResult = {
          language,
          legalDocumentType: parsed.legalDocumentType || doc.category,
          jurisdictionOrContext:
            parsed.jurisdictionOrContext || 'Not explicitly specified in document',
          simplifiedOverview:
            parsed.simplifiedOverview || 'Legal document processing completed.',
          parties: parsed.parties ?? [],
          keyDates: parsed.keyDates ?? [],
          obligations: parsed.obligations ?? [],
          importantClauses: (parsed.importantClauses ?? []).map((c) => ({
            section: c.section,
            title: c.title,
            originalExcerpt: c.originalExcerpt,
            plainExplanation: c.plainExplanation,
            riskLevel: (['Low', 'Medium', 'High'].includes(c.riskLevel)
              ? c.riskLevel
              : 'Medium') as 'Low' | 'Medium' | 'High',
          })),
          termsAndConditions: parsed.termsAndConditions ?? [],
          disclaimer:
            language === 'Hindi'
              ? 'सूचनात्मक अस्वीकरण: AI द्वारा तैयार की गई यह कानूनी व्याख्या केवल सामान्य जानकारी के लिए है और यह किसी योग्य वकील की पेशेवर कानूनी सलाह का विकल्प नहीं है।'
              : 'Informational Disclaimer: AI-generated explanations are provided for informational purposes only and are not a substitute for professional legal advice.',
          processedAt: new Date().toISOString(),
        };

        doc.legalProcessing = {
          ...(doc.legalProcessing ?? {}),
          [language]: legalResult,
        };

        res.json({ legalResult, document: serializeDocument(doc) });
      } catch (err) {
        res.status(502).json({
          error: extractFriendlyAiError(
            err,
            'Unable to complete legal document processing.'
          ),
        });
      }
    }
  );

  // MODULE 4: AI Legal Chatbot (Per-User & Per-Document Isolated History)
  app.get(
    '/api/documents/:id/chat',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      const key = getChatKey(req.user!.id, doc.id);
      res.json({ messages: chatHistoryByUserDoc.get(key) ?? [] });
    }
  );

  app.delete(
    '/api/documents/:id/chat',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }
      const key = getChatKey(req.user!.id, doc.id);
      chatHistoryByUserDoc.delete(key);
      res.json({ cleared: true });
    }
  );

  app.post(
    '/api/documents/:id/chat',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      if (!rawMessage) {
        res.status(400).json({ error: 'Please enter a question about the selected document.' });
        return;
      }
      if (rawMessage.length > 2000) {
        res.status(400).json({ error: 'Question is too long (maximum 2,000 characters).' });
        return;
      }

      const language: AppLanguage = req.body?.language === 'Hindi' ? 'Hindi' : 'English';
      const key = getChatKey(req.user!.id, doc.id);
      const history = chatHistoryByUserDoc.get(key) ?? [];

      const recentContext = history
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n');

      try {
        const ai = getGeminiClient();
        const contents = buildDocumentPromptParts(
          doc,
          `${recentContext ? `Previous conversation about "${doc.name}":\n${recentContext}\n\n` : ''}User Question: ${rawMessage}

Instructions:
- Answer STRICTLY based on the content of "${doc.name}".
- Write your "answer" clearly in ${language} without distorting legal terms.
- If the document does NOT contain the requested information, set "foundInDocument" to false and clearly explain in ${language} that the selected document does not contain that information.
- When the answer IS found in the document, set "foundInDocument" to true and include 1 to 3 "references" citing the relevant section title, a short verbatim quote from the original document, and pageHint (e.g., "Page 1") if available.`
        );

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents,
          config: {
            systemInstruction: `You are DocuTrust AI Legal Assistant. Answer user questions grounded strictly in the selected document. Never fabricate details not present in the document. Respond in ${language}.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                answer: { type: Type.STRING },
                foundInDocument: { type: Type.BOOLEAN },
                references: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      section: { type: Type.STRING },
                      quote: { type: Type.STRING },
                      pageHint: { type: Type.STRING },
                    },
                    required: ['section', 'quote'],
                  },
                },
              },
              required: ['answer', 'foundInDocument', 'references'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          answer?: string;
          foundInDocument?: boolean;
          references?: ChatReference[];
        };

        const userMsg: ChatMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: 'user',
          content: rawMessage,
          language,
          createdAt: new Date().toISOString(),
        };

        const assistantMsg: ChatMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: 'assistant',
          content:
            parsed.answer?.trim() ||
            'The selected document does not appear to contain enough information to answer that question.',
          language,
          foundInDocument: Boolean(parsed.foundInDocument),
          references: (parsed.references ?? []).slice(0, 4),
          createdAt: new Date().toISOString(),
        };

        const updatedHistory = [...history, userMsg, assistantMsg].slice(-40);
        chatHistoryByUserDoc.set(key, updatedHistory);

        res.json({ message: assistantMsg, messages: updatedHistory });
      } catch (err) {
        res.status(502).json({
          error: extractFriendlyAiError(err, 'Unable to generate chatbot response.'),
        });
      }
    }
  );

  // MODULE 5: PDF Analysis Report Generation
  app.get(
    '/api/documents/:id/report/pdf',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const doc = documentsById.get(req.params.id);
      if (!doc || doc.userId !== req.user!.id) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      try {
        const pdfBytes = await generateDocumentReportPdf(
          serializeDocument(doc),
          req.user!.name
        );
        const isDownload = req.query.download === '1';
        const baseName = sanitizeFilenameForHeader(
          doc.name.replace(/\.[^.]+$/, '')
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `${isDownload ? 'attachment' : 'inline'}; filename="DocuTrust_Report_${baseName}.pdf"`
        );
        res.send(Buffer.from(pdfBytes));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to generate PDF report.';
        res.status(500).json({ error: message });
      }
    }
  );

  // Error handler for multer limits
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DocuTrust AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
