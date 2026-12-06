import {
  FileCheck2,
  FileSearch,
  FolderOpen,
  Languages,
  LayoutDashboard,
  MessageSquareText,
  Scale,
  ScanSearch,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { NavSection } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  documentCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'documents', label: 'My Documents', icon: FolderOpen },
  { id: 'analysis', label: 'AI Document Analysis', icon: FileSearch },
  { id: 'verification', label: 'Document Verification', icon: ShieldCheck },
  { id: 'modifications', label: 'Suspicious Modifications', icon: ScanSearch },
  { id: 'legal', label: 'Legal Processing', icon: Scale },
  { id: 'simplify', label: 'Simplify Documents', icon: Languages },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'reports', label: 'Report Generation', icon: FileCheck2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  documentCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  function handleNavClick(section: NavSection) {
    onSelectSection(section);
    onCloseMobile();
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E9EAF3]">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E9EAF3] shrink-0">
        <BrandLogo />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 rounded-lg text-[#898BA2] hover:text-[#20213A] hover:bg-[#F7F8FC] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="Primary dashboard navigation"
        className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors text-left cursor-pointer ${
                isActive
                  ? 'bg-[#7165EE] text-white shadow-[0_4px_12px_rgba(113,101,238,0.28)]'
                  : 'text-[#20213A] hover:bg-[#F7F8FC] hover:text-[#5C50D9]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-[17px] h-[17px] shrink-0 ${
                    isActive ? 'text-white' : 'text-[#898BA2]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.id === 'documents' && (
                <span
                  className={`text-xs tabular-nums shrink-0 ${
                    isActive ? 'text-indigo-100' : 'text-[#898BA2]'
                  }`}
                >
                  {documentCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Subtle Workspace Footer */}
      <div className="px-5 py-4 border-t border-[#E9EAF3] text-xs text-[#898BA2]">
        <p className="font-medium text-[#20213A]">DocuTrust AI</p>
        <p className="mt-0.5">Document Intelligence Suite</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar (240px) */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[240px] z-30">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#172D69]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[260px] max-w-[82vw] h-full shadow-xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
