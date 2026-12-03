import type { HTMLAttributes, ReactNode } from "react";
import { cnOverride } from "../utils/cn";

export type WellTone = "neutral" | "danger";

export interface WellProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  /**
   * `danger` is for a destructive zone inside a settings card ("Delete this
   * workspace"): the danger tint, still with no border, so the card stays the
   * only frame on the screen and the red is the tint plus the button's word.
   */
  tone?: WellTone;
}

const TONES: Record<WellTone, string> = {
  neutral: "bg-well",
  danger: "bg-danger-surface",
};

/**
 * A tinted box inside a card.
 *
 * ── Why it exists ───────────────────────────────────────────────────────
 *
 * "One level of card" is the rule (design-system.md, Card), and the
 * December 2026 audit still found twenty-odd framed boxes inside framed
 * cards: figure pairs on Learn, sequence steps in Outreach, persona blocks on
 * the ICP form, danger zones in Privacy, each a hand-typed
 * `rounded-md border … p-3` with its own padding and its own border token,
 * two of which (`border-border`) did not exist and painted in the text
 * colour. A border inside a border is the "box in a box" that makes a dense
 * screen look busy; a tint groups the same content with one less line.
 *
 * The radius is the card's minus its inset (16 - 16 ≈ the 10px control
 * radius), the concentric rule. The inset is `compact`, one step under the
 * card's, so a well's text sits visibly inside the card's text edge.
 */
export function Well({ children, tone = "neutral", className, ...rest }: WellProps) {
  return (
    <div {...rest} className={cnOverride(`rounded-md p-compact ${TONES[tone]}`, className)}>
      {children}
    </div>
  );
}
