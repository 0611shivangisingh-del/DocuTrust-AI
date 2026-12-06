import type {
  AnalysisResult,
  AppLanguage,
  ChatMessage,
  DocumentCategory,
  DocumentRecord,
  LegalProcessingResult,
  ModificationDetectionResult,
  SimplificationResult,
  SimplifyLanguage,
  User,
  VerificationResult,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const errorMessage =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status})`;
    throw new Error(errorMessage);
  }

  return data as T;
}

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginDemoUser(): Promise<{ token: string; user: User }> {
  return apiRequest('/api/auth/demo', {
    method: 'POST',
  });
}

export async function fetchDocuments(): Promise<DocumentRecord[]> {
  const data = await apiRequest<{ documents: DocumentRecord[] }>('/api/documents');
  return data.documents;
}

export async function uploadDocument(payload: {
  file: File;
  category: DocumentCategory;
  extractedText?: string;
}): Promise<DocumentRecord> {
  const formData = new FormData();
  formData.append('file', payload.file);
  formData.append('category', payload.category);
  if (payload.extractedText) {
    formData.append('extractedText', payload.extractedText);
  }

  const data = await apiRequest<{ document: DocumentRecord }>('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
  return data.document;
}

export async function updateDocumentCategory(
  id: string,
  category: DocumentCategory
): Promise<DocumentRecord> {
  const data = await apiRequest<{ document: DocumentRecord }>(
    `/api/documents/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ category }),
    }
  );
  return data.document;
}

export async function deleteDocument(id: string): Promise<void> {
  await apiRequest<{ deletedId: string }>(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function fetchDocumentBlob(
  id: string,
  download = false
): Promise<Blob> {
  const headers = new Headers();
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const suffix = download ? '?download=1' : '';
  const response = await fetch(
    `${API_BASE}/api/documents/${encodeURIComponent(id)}/file${suffix}`,
    { headers }
  );
  if (!response.ok) {
    throw new Error('Unable to load document file.');
  }
  return response.blob();
}

export async function analyzeDocument(
  id: string
): Promise<{ analysis: AnalysisResult; document: DocumentRecord }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/analyze`, {
    method: 'POST',
  });
}

export async function verifyDocument(
  id: string
): Promise<{ verification: VerificationResult; document: DocumentRecord }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
  });
}

export async function simplifyDocument(
  id: string,
  language: SimplifyLanguage
): Promise<{ simplification: SimplificationResult; document: DocumentRecord }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/simplify`, {
    method: 'POST',
    body: JSON.stringify({ language }),
  });
}

export async function detectDocumentModifications(
  id: string,
  compareDocumentId?: string
): Promise<{ report: ModificationDetectionResult; document: DocumentRecord }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/detect-modifications`, {
    method: 'POST',
    body: JSON.stringify({
      compareDocumentId: compareDocumentId || undefined,
    }),
  });
}

export async function processLegalDocument(
  id: string,
  language: AppLanguage
): Promise<{ legalResult: LegalProcessingResult; document: DocumentRecord }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/legal-process`, {
    method: 'POST',
    body: JSON.stringify({ language }),
  });
}

export async function fetchDocumentChatHistory(id: string): Promise<ChatMessage[]> {
  const data = await apiRequest<{ messages: ChatMessage[] }>(
    `/api/documents/${encodeURIComponent(id)}/chat`
  );
  return data.messages;
}

export async function sendDocumentChatMessage(
  id: string,
  payload: { message: string; language: AppLanguage }
): Promise<{ message: ChatMessage; messages: ChatMessage[] }> {
  return apiRequest(`/api/documents/${encodeURIComponent(id)}/chat`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function clearDocumentChatHistory(id: string): Promise<void> {
  await apiRequest(`/api/documents/${encodeURIComponent(id)}/chat`, {
    method: 'DELETE',
  });
}

export async function fetchDocumentReportPdfBlob(
  id: string,
  download = false
): Promise<Blob> {
  const headers = new Headers();
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const suffix = download ? '?download=1' : '';
  const response = await fetch(
    `${API_BASE}/api/documents/${encodeURIComponent(id)}/report/pdf${suffix}`,
    { headers }
  );
  if (!response.ok) {
    throw new Error('Unable to generate PDF report.');
  }
  return response.blob();
}
