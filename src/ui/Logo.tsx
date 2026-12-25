export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--teal)" />
        <rect x="14" y="16" width="36" height="32" rx="7" fill="none" stroke="#f6efe4" strokeWidth="4" />
        <path d="M14 27h36" stroke="#f6efe4" strokeWidth="4" />
        <circle cx="40" cy="38" r="5" fill="var(--coral)" />
      </svg>
      <b>Slotwise</b>
    </span>
  )
}
