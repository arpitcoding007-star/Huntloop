import { forwardRef, useId } from "react";
import { Sparkles, type LucideIcon, type LucideProps } from "lucide-react";

/**
 * The assistant's mark: the sparkle, stroked with one gradient running left
 * to right, from the brand blue to the model's violet (owner, 5 Dec 2026:
 * "everywhere"). Use it wherever `Sparkles` would go, including as an
 * `icon` prop, since it takes the same props.
 *
 * The gradient is in the icon's own 24-unit space (`userSpaceOnUse`), so it
 * crosses the star, the small cross and the dot as one sweep rather than
 * restarting on each stroke. On a solid fill (the phone dock's key) set
 * `--hl-ai-grad-from` and `--hl-ai-grad-to` to light colours.
 */
export const AssistantIcon = forwardRef<SVGSVGElement, LucideProps>(function AssistantIcon(props, ref) {
  const id = `hl-ai-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <Sparkles ref={ref} {...props} stroke={`url(#${id})`}>
      <defs>
        <linearGradient id={id} x1="2" y1="12" x2="22" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--hl-ai-grad-from, var(--hl-brand-vivid))" }} />
          <stop offset="1" style={{ stopColor: "var(--hl-ai-grad-to, var(--hl-ai))" }} />
        </linearGradient>
      </defs>
    </Sparkles>
  );
}) as LucideIcon;
