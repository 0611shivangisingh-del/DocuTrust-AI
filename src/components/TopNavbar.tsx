import { LogOut, Menu } from 'lucide-react';
import { getUserInitials } from '../utils/documentLogic';
import type { User } from '../types';

interface TopNavbarProps {
  user: User;
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

export function TopNavbar({ user, onLogout, onOpenMobileMenu }: TopNavbarProps) {
  const initials = getUserInitials(user.name);

  return (
    <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-[#E9EAF3] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile Menu Button + DocuTrust AI & Document Intelligence label */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-xl text-[#20213A] hover:bg-[#F7F8FC] transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-bold text-base text-[#20213A] tracking-tight whitespace-nowrap font-[Manrope]">
            DocuTrust AI
          </span>
          <span className="hidden sm:inline text-[#E9EAF3]" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline text-sm font-medium text-[#898BA2] truncate">
            Document Intelligence
          </span>
        </div>
      </div>

      {/* Right: Logged-in user + Logout button */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-full bg-[#7165EE]/12 text-[#5C50D9] font-semibold text-xs flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {initials}
          </div>
          <div className="hidden sm:block text-right leading-tight">
            <p className="text-sm font-semibold text-[#20213A] whitespace-nowrap">
              {user.name}
            </p>
            <p className="text-xs text-[#898BA2] whitespace-nowrap">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] hover:border-[#D7D9EA] text-sm font-medium text-[#20213A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#898BA2]" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}
