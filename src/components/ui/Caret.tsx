/** The small filled arrow of menus and select boxes. */
export function Caret({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M7 10l5 5 5-5z" />
    </svg>
  );
}
