"use client";

import { Info, Send } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Button } from "./Button";

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  /** Read aloud as the field's name. */
  label: string;
  placeholder?: string;
  /** Waiting for an answer: the field and the chips are held. */
  busy?: boolean;
  /** Why this person cannot send (a read-only role). The button explains it instead of sending. */
  blocked?: string;
  /** One-tap starts, in a single scrolling row above the field. */
  suggestions?: readonly string[];
  onSuggest?: (s: string) => void;
  /** What the answers promise (the FACT / INFERENCE / UNKNOWN key), behind an ⓘ. */
  legend?: ReactNode;
  className?: string;
}

/**
 * The one composer: the opportunity assistant, the AI panel and Ask share it
 * (design/mobile/AUDIT.md §3.5, finding A8).
 *
 * · No resize handle: the field grows with its text from one line to six.
 * · Send sits inside the field's bottom-right corner, so the field and its
 *   action read as one control.
 * · A 1px brand ring on focus, around the whole control.
 * · Suggestions are one horizontal row that scrolls, never a ragged grid.
 * · The legend for the claim badges is an ⓘ that opens beneath, not a
 *   sentence with badges wedged into it.
 *
 * ⌘/Ctrl + Enter sends; Enter is a new line, as in every long-form field.
 */
export function Composer({
  value,
  onChange,
  onSend,
  label,
  placeholder,
  busy,
  blocked,
  suggestions,
  onSuggest,
  legend,
  className,
}: ComposerProps) {
  const legendId = useId();
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      {suggestions && suggestions.length > 0 && (
        <div className="-mx-(--hl-inset-card) flex snap-x gap-1.5 overflow-x-auto px-(--hl-inset-card) [scrollbar-width:none]" aria-label="Suggested questions" role="group">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => onSuggest?.(s)}
              className="hl-focusable shrink-0 snap-start rounded-(--hl-radius-control) border border-line bg-surface px-2.5 py-1 text-caption whitespace-nowrap text-fg-secondary pointer-coarse:min-h-11 pointer-coarse:py-0 transition-colors duration-(--hl-duration-fast) hover:border-brand-border hover:bg-hover hover:text-fg disabled:opacity-60"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div
        className={cn(
          "relative flex items-end rounded-(--hl-radius-control) border border-line bg-field transition-[border-color,box-shadow,background-color] duration-(--hl-duration-fast)",
          "hover:border-line-strong focus-within:border-brand focus-within:bg-surface focus-within:shadow-[0_0_0_1px_var(--hl-brand)]",
          busy && "opacity-70",
        )}
      >
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              if (!busy && !blocked) onSend();
            }
          }}
          disabled={busy}
          rows={1}
          aria-label={label}
          aria-describedby={legend ? legendId : undefined}
          placeholder={placeholder}
          className="block max-h-[calc(6lh+1rem)] min-h-11 w-full resize-none bg-transparent py-2.5 pr-12 pl-3 text-ui leading-6 text-fg outline-none [field-sizing:content] placeholder:text-fg-muted disabled:cursor-not-allowed"
        />
        <div className="absolute right-1.5 bottom-1.5">
          <Button
            variant="primary"
            size="sm"
            icon={Send}
            aria-label={busy ? "Thinking" : "Send"}
            disabled={busy || !value.trim()}
            loading={busy}
            onClick={onSend}
            pending={blocked}
            className="size-8"
          />
        </div>
      </div>

      {legend && (
        <details className="group text-micro text-fg-muted">
          <summary className="hl-focusable hl-hit inline-flex cursor-pointer list-none items-center gap-1 rounded-sm">
            <Info className="size-3.5" strokeWidth={1.75} aria-hidden />
            How answers cite
          </summary>
          <div id={legendId} className="mt-1.5 leading-normal">
            {legend}
          </div>
        </details>
      )}
    </div>
  );
}
