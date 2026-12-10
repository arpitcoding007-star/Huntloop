/**
 * The one pointer the landing page draws, wherever one appears (the hero's
 * Approve press, and the Approval and Proof tours): Huntloop blue with a white
 * edge. Its tip is at (5, 3) in the 24-unit box.
 */
export function CursorArrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden className={className} viewBox="0 0 24 24" width="22" height="22">
      <path
        d="M5 3.2v15.6c0 .5.6.8 1 .4l3.7-3.6 2.5 5.6c.2.4.6.6 1 .4l2-.9c.4-.2.6-.6.4-1l-2.5-5.5h5.2c.5 0 .8-.6.4-1L6 2.8c-.4-.3-1-.1-1 .4Z"
        style={{ fill: "var(--hl-brand-vivid)", stroke: "#fff" }}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}
