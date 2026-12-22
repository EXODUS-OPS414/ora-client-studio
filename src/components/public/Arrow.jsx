/** The homepage's fine diagonal arrow, drawn in the current colour. */
export function DiagArrow({ className }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="square"
      className={className}
    >
      <path d="M2.2 11.8 11.8 2.2M4.4 2.2h7.4v7.4" />
    </svg>
  );
}

/** The two-line menu mark. */
export function Burger() {
  return (
    <span aria-hidden="true" className="inline-flex w-[18px] flex-col gap-[5px]">
      <span className="h-px w-full bg-current" />
      <span className="h-px w-full bg-current" />
    </span>
  );
}