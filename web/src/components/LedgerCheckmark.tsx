export function LedgerCheckmark({ size = 24, draw = false }: { size?: number; draw?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="ledger-checkmark"
      data-draw={draw || undefined}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 12 4 4L19 6" pathLength="1" />
    </svg>
  )
}
