"use client";

import { useRef } from "react";
import { cn } from "../utils/cn";
import { useSlidingIndicator } from "../utils/slide";

/**
 * The raised chip under the current segment or tab, gliding between them
 * on a spring (utils/slide.ts). Rendered as the first child of a
 * `relative` row whose items carry `data-active`; a client island, so the
 * row itself can stay a Server Component.
 */
export function SlideIndicator({
  activeKey,
  memoryKey,
  className,
}: {
  activeKey: string | undefined;
  memoryKey: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useSlidingIndicator(ref, activeKey, memoryKey);
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none absolute top-0 left-0 opacity-0", className)}
    />
  );
}
