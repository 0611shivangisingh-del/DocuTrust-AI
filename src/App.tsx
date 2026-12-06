import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { TopNavbar } from './components/TopNavbar';
import { DashboardHome } from './components/DashboardHome';
import { MyDocumentsView } from './components/MyDocumentsView';
import { AnalysisView } from './components/AnalysisView';
import { VerificationView } from './components/VerificationView';
import { SimplifyView } from './components/SimplifyView';
import { ModificationDetectionView } from './components/ModificationDetectionView';
import { LegalProcessingView } from './components/LegalProcessingView';
import { AIChatbotView } from './components/AIChatbotView';
import { ReportGenerationView } from './components/ReportGenerationView';
import { SettingsView } from './components/SettingsView';
import { DocumentPreviewModal } from './components/DocumentPreviewModal';
import {
  deleteDocument,
  fetchDocumentBlob,
  fetchDocuments,
  loginDemoUser,
  setAuthToken,
  updateDocumentCategory,
} from './services/api';
import type {
  AppLanguage,
  DocumentCategory,
  DocumentRecord,
  NavSection,
  User,
} from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [uploadNoticeResetKey, setUploadNoticeResetKey] = useState(0);
  const [appLanguage, setAppLanguage] = useState<AppLanguage>('English');

  const loadUserDocuments = useCallback(async () => {
    setLoadingDocs(true);
    setBannerError(null);
    try {
      const docs = await fetchDocuments();
      setDocuments(docs);
      setSelectedDocId((prev) =>
        docs.some((d) => d.id === prev) ? prev : (docs[0]?.id ?? '')
      );
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to load documents.'
      );
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  const handleAuthenticated = useCallback(
    (token: string, authedUser: User) => {
      setAuthToken(token);
      setUser(authedUser);
      setActiveSection('dashboard');
      void loadUserDocuments();
    },
    [loadUserDocuments]
  );

  const autostartAttemptedRef = useRef(false);

  // Allow ?autostart=1 to open the sample workspace once on initial load
  useEffect(() => {
    if (autostartAttemptedRef.current) return;
    autostartAttemptedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      void loginDemoUser()
        .then(({ token, user: demoUser }) => {
          handleAuthenticated(token, demoUser);
        })
        .catch(() => {
          // Stay on login screen if demo init fails
        });
    }
  }, [handleAuthenticated]);

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setDocuments([]);
    setSelectedDocId('');
    setPreviewDoc(null);
    setActiveSection('dashboard');
    setMobileMenuOpen(false);
    setBannerError(null);
  }

  function handleDocumentUploaded(doc: DocumentRecord) {
    setDocuments((prev) => [doc, ...prev]);
    setSelectedDocId(doc.id);
  }

  function handleDocumentUpdated(updated: DocumentRecord) {
    setDocuments((prev) =>
      prev.map((doc) => (doc.id === updated.id ? updated : doc))
    );
  }

  async function handleCategoryChange(docId: string, category: DocumentCategory) {
    setBannerError(null);
    try {
      const updated = await updateDocumentCategory(docId, category);
      handleDocumentUpdated(updated);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to update document category.'
      );
    }
  }

  async function handleDownload(doc: DocumentRecord) {
    setBannerError(null);
    try {
      const blob = await fetchDocumentBlob(doc.id, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to download document.'
      );
    }
  }

  async function handleDelete(doc: DocumentRecord) {
    setBannerError(null);
    try {
      await deleteDocument(doc.id);
      setDocuments((prev) => {
        const next = prev.filter((d) => d.id !== doc.id);
        if (selectedDocId === doc.id) {
          setSelectedDocId(next[0]?.id ?? '');
        }
        return next;
      });
      if (previewDoc?.id === doc.id) {
        setPreviewDoc(null);
      }
      setUploadNoticeResetKey((k) => k + 1);
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : 'Unable to delete document.'
      );
    }
  }

  function handleNavigateWithDoc(section: NavSection, docId?: string) {
    if (docId) {
      setSelectedDocId(docId);
    }
    setActiveSection(section);
  }

  if (!user) {
    return <AuthView onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#20213A]">
      {/* Fixed 240px Left Sidebar (Desktop) + Responsive Drawer (Mobile/Tablet) */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        documentCount={documents.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area Offset by 240px on Desktop */}
      <div className="lg:pl-[240px] min-h-screen flex flex-col">
        <TopNavbar
          user={user}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {bannerError && (
            <div
              role="alert"
              className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-4"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs font-semibold text-red-800 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardHome
              documents={documents}
              loading={loadingDocs}
              uploadNoticeResetKey={uploadNoticeResetKey}
              onUploaded={handleDocumentUploaded}
              onPreview={setPreviewDoc}
              onDownload={(doc) => void handleDownload(doc)}
              onDelete={(doc) => void handleDelete(doc)}
              onNavigateWithDoc={handleNavigateWithDoc}
            />
          )}

          {activeSection === 'documents' && (
            <MyDocumentsView
              documents={documents}
              loading={loadingDocs}
              onUploaded={handleDocumentUploaded}
              onCategoryChange={handleCategoryChange}
              onPreview={setPreviewDoc}
              onDownload={(doc) => void handleDownload(doc)}
              onDelete={(doc) => void handleDelete(doc)}
              onNavigateWithDoc={handleNavigateWithDoc}
            />
          )}

          {activeSection === 'analysis' && (
            <AnalysisView
              documents={documents}
              selectedDocId={selectedDocId}
              onSelectDoc={setSelectedDocId}
              onDocumentUpdated={handleDocumentUpdated}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'verification' && (
            <VerificationView
              documents={documents}
              selectedDocId={selectedDocId}
              onSelectDoc={setSelectedDocId}
              onDocumentUpdated={handleDocumentUpdated}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'modifications' && (
            <ModificationDetectionView
              documents={documents}
              selectedDocId={selectedDocId}
              onSelectDoc={setSelectedDocId}
              onDocumentUpdated={handleDocumentUpdated}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'legal' && (
            <LegalProcessingView
              documents={documents}
              selectedDocId={selectedDocId}
              defaultLanguage={appLanguage}
              onSelectDoc={setSelectedDocId}
              onDocumentUpdated={handleDocumentUpdated}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'simplify' && (
            <SimplifyView
              documents={documents}
              selectedDocId={selectedDocId}
              defaultLanguage={appLanguage}
              onSelectDoc={setSelectedDocId}
              onDocumentUpdated={handleDocumentUpdated}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'assistant' && (
            <AIChatbotView
              documents={documents}
              selectedDocId={selectedDocId}
              defaultLanguage={appLanguage}
              onSelectDoc={setSelectedDocId}
              onPreview={setPreviewDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'reports' && (
            <ReportGenerationView
              documents={documents}
              selectedDocId={selectedDocId}
              onSelectDoc={setSelectedDocId}
              onNavigateWithDoc={handleNavigateWithDoc}
              onGoToUpload={() => setActiveSection('dashboard')}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              user={user}
              documents={documents}
              appLanguage={appLanguage}
              onChangeAppLanguage={setAppLanguage}
            />
          )}
        </main>
      </div>

      <DocumentPreviewModal
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
        onDownload={(doc) => void handleDownload(doc)}
      />
    </div>
  );
}
