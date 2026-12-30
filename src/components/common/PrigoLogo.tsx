interface PrigoLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  variant?: 'onDark' | 'onLight';
}

export function PrigoLogo({
  size = 'md',
  showWordmark = true,
  variant = 'onDark',
}: PrigoLogoProps) {
  const iconDimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-16 w-16' : 'h-9 w-9';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Custom WhatsApp-style speech bubble + bold P monogram */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="prigo-wa-bubble" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#25D366" />
            <stop offset="100%" stopColor="#00A884" />
          </linearGradient>
        </defs>
        {/* Outer white ring for crisp contrast on teal headers */}
        <path
          d="M32 6C17.64 6 6 17.3 6 31.25c0 4.9 1.44 9.48 3.93 13.35L6 57.5l13.48-3.52A26.5 26.5 0 0 0 32 56.5c14.36 0 26-11.3 26-25.25C58 17.3 46.36 6 32 6Z"
          fill={variant === 'onDark' ? '#ffffff' : '#008069'}
        />
        <path
          d="M32 9.5c-12.43 0-22.5 9.74-22.5 21.75 0 4.44 1.38 8.56 3.74 12.01l-2.67 8.79 9.26-2.42a22.9 22.9 0 0 0 12.17 3.37c12.43 0 22.5-9.74 22.5-21.75S44.43 9.5 32 9.5Z"
          fill="url(#prigo-wa-bubble)"
        />
        {/* Bold crisp "P" */}
        <path
          d="M23.5 19.5h10.2c5.4 0 8.8 3.1 8.8 7.85 0 4.78-3.4 7.85-8.8 7.85h-4.65v8.3h-5.55V19.5Zm5.55 11.15h4.25c2.3 0 3.65-1.15 3.65-3.3s-1.35-3.3-3.65-3.3h-4.25v6.6Z"
          fill="#ffffff"
        />
        {/* Subtle check/status sparkle dot */}
        <circle cx="43.5" cy="40.5" r="3.2" fill="#075E54" stroke="#ffffff" strokeWidth="1.5" />
      </svg>

      {showWordmark && (
        <div className="flex items-center gap-1.5 leading-none">
          <span
            className={`font-bold tracking-tight ${
              size === 'lg' ? 'text-2xl' : 'text-[19px]'
            } ${variant === 'onDark' ? 'text-white' : 'text-[#111b21]'}`}
          >
            Prigo
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              variant === 'onDark'
                ? 'bg-[#25D366]/25 text-[#d9fdd3] ring-1 ring-inset ring-white/20'
                : 'bg-[#e7fce3] text-[#008069] ring-1 ring-inset ring-[#008069]/20'
            }`}
          >
            CRM
          </span>
        </div>
      )}
    </div>
  );
}
