"use client";

import { LoopMascot } from "./LoopMascot";

/**
 * Loop as the picture in an empty, no-results or error state (the `art` slot
 * of EmptyState and ErrorState). Waits calmly in an empty list, shrugs once
 * at a search with no match, reacts once to a failure, then rests. Hidden
 * Loop renders nothing, and the state shows its usual icon instead.
 */
export function LoopArt({ kind = "empty", size = 84 }: { kind?: "empty" | "noResults" | "error"; size?: number }) {
  return (
    <LoopMascot
      action={kind === "empty" ? "idle" : kind}
      framing="figure"
      size={size}
    />
  );
}
