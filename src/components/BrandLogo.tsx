interface BrandLogoProps {
  compact?: boolean;
}

export function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7165EE] to-[#172D69] flex items-center justify-center shadow-sm shrink-0"
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L4.5 5.8V11.3C4.5 16.2 7.7 20.6 12 22C16.3 20.6 19.5 16.2 19.5 11.3V5.8L12 2.5Z"
            stroke="white"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M8.8 12.2L11 14.4L15.4 9.8"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-bold text-[17px] tracking-tight text-[#20213A] whitespace-nowrap font-[Manrope]">
          DocuTrust <span className="text-[#7165EE]">AI</span>
        </span>
      )}
    </div>
  );
}
