export function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 32 32"
        aria-hidden="true"
        width="30"
        height="30"
        fill="none"
      >
        <circle
          cx="14"
          cy="14"
          r="11"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          d="m22 22 7 7M21 7l3-3"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="14" cy="14" r="6.5" fill="var(--mark)" />
      </svg>
      SearchIntel
    </div>
  );
}
