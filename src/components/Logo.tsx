interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** A little vinyl disc with a sparkle sticker — the Second Spin mark. */
export function LogoMark({ size = 34, className }: LogoMarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="20" cy="20" r="19" fill="#2A211B" />
      <circle cx="20" cy="20" r="14.6" stroke="#FFF6E8" strokeOpacity="0.26" strokeWidth="1.1" />
      <circle cx="20" cy="20" r="11.6" stroke="#FFF6E8" strokeOpacity="0.2" strokeWidth="1.1" />
      <circle cx="20" cy="20" r="8.2" fill="#EB5E3B" />
      <circle cx="20" cy="20" r="5.6" stroke="#FFF6E8" strokeOpacity="0.55" strokeWidth="0.9" />
      <circle cx="20" cy="20" r="2.2" fill="#FFF6E8" />
      <circle cx="20" cy="20" r="0.9" fill="#2A211B" />
      <path
        d="M30.1 7.4l1.25 3.15 3.15 1.25-3.15 1.25-1.25 3.15-1.25-3.15-3.15-1.25 3.15-1.25z"
        fill="#F3BF4F"
        stroke="#2A211B"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
