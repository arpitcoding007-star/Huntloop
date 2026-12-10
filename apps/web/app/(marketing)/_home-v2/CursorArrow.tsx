/**
 * The one pointer the landing page draws, wherever one appears (the hero's
 * Approve press, and the Approval and Proof tours): Huntloop blue with a white
 * edge. Its tip is at (2, 2) in the 22 x 26 box.
 */
export function CursorArrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} width="22" height="26" viewBox="0 0 22 26">
      <path
        d="M2 2l18 11-8 1.5L8 23z"
        style={{ fill: "var(--hl-brand-vivid)", stroke: "#fff" }}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
