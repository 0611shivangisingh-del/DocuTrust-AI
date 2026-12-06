export type NavSection =
  | 'dashboard'
  | 'documents'
  | 'analysis'
  | 'verification'
  | 'modifications'
  | 'legal'
  | 'simplify'
  | 'assistant'
  | 'reports'
  | 'settings';

export const DOCUMENT_CATEGORIES = [
  'Marks Card',
  'Certificate',
  'Bank Statement',
  'Legal Document',
  'Financial & Billing',
  'Compliance & Policy',
  'General',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const SIMPLIFY_LANGUAGES = [
  'English',
  'Hindi',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Mandarin Chinese',
  'Arabic',
] as const;

export type SimplifyLanguage = (typeof SIMPLIFY_LANGUAGES)[number];

export type AppLanguage = 'English' | 'Hindi';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AnalysisRisk {
  title: string;
  severity: 'High' | 'Medium' | 'Low';
  explanation: string;
}

export interface AnalysisResult {
  summary: string;
  documentType: string;
  keyFindings: string[];
  entities: Array<{ label: string; value: string }>;
  risks: AnalysisRisk[];
  recommendations: string[];
  analyzedAt: string;
}

export interface VerificationCheck {
  criterion: string;
  status: 'Passed' | 'Needs Review' | 'Issue Found';
  detail: string;
}

export interface VerificationResult {
  overallStatus: 'Verified' | 'Review Recommended' | 'Attention Required';
  summary: string;
  checks: VerificationCheck[];
  missingElements: string[];
  complianceNotes: string[];
  verifiedAt: string;
}

export interface SimplificationResult {
  language: string;
  readingLevel: string;
  plainSummary: string;
  keyPoints: string[];
  glossary: Array<{ term: string; meaning: string }>;
  actionItems: string[];
  simplifiedAt: string;
}

export interface ConfirmedObservation {
  category: 'Metadata' | 'PDF Structure' | 'Formatting' | 'Version Diff';
  title: string;
  detail: string;
  severity: 'Info' | 'Notable' | 'Warning';
}

export interface SuspiciousRegion {
  id: string;
  excerpt: string;
  reason: string;
  confidence: 'Low' | 'Medium' | 'High';
  pageHint?: number;
  category: 'Content Inconsistency' | 'Formatting Anomaly' | 'Potential Alteration' | 'Missing Context';
}

export interface VersionDiffSummary {
  comparedDocumentId: string;
  comparedDocumentName: string;
  addedLines: string[];
  removedLines: string[];
  unchangedCount: number;
}

export interface ModificationDetectionResult {
  overallRiskLevel: 'Low' | 'Moderate' | 'Elevated';
  summary: string;
  confirmedObservations: ConfirmedObservation[];
  suspiciousRegions: SuspiciousRegion[];
  versionComparison?: VersionDiffSummary;
  disclaimer: string;
  analyzedAt: string;
}

export interface LegalParty {
  name: string;
  role: string;
}

export interface LegalDateEntry {
  label: string;
  date: string;
  significance: string;
}

export interface LegalObligation {
  party: string;
  obligation: string;
  deadline: string;
}

export interface LegalClause {
  section: string;
  title: string;
  originalExcerpt: string;
  plainExplanation: string;
  riskLevel: 'Low' | 'Medium' | 'High';
}

export interface LegalProcessingResult {
  language: AppLanguage;
  legalDocumentType: string;
  jurisdictionOrContext: string;
  simplifiedOverview: string;
  parties: LegalParty[];
  keyDates: LegalDateEntry[];
  obligations: LegalObligation[];
  importantClauses: LegalClause[];
  termsAndConditions: string[];
  disclaimer: string;
  processedAt: string;
}

export interface ChatReference {
  section: string;
  quote: string;
  pageHint?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: AppLanguage;
  foundInDocument?: boolean;
  references?: ChatReference[];
  createdAt: string;
}

export interface DocumentSecurityMetadata {
  sha256: string;
  magicBytesVerified: boolean;
  pdfVersion?: string;
  incrementalUpdates?: number;
  producer?: string;
  creator?: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  category: DocumentCategory;
  uploadedAt: string;
  textPreview: string;
  security?: DocumentSecurityMetadata;
  analysis?: AnalysisResult;
  verification?: VerificationResult;
  simplifications?: Record<string, SimplificationResult>;
  modificationReport?: ModificationDetectionResult;
  legalProcessing?: Record<string, LegalProcessingResult>;
}

export interface DocumentStats {
  totalDocuments: number;
  totalBytes: number;
  analyzedCount: number;
  verifiedCount: number;
  simplifiedCount: number;
  categoryCounts: Record<string, number>;
}
