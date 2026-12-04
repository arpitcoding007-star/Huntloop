"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "../utils/cn";

export interface StepperProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "min" | "max" | "step"> {
  /** A string, as a number field holds one: empty means "not set". */
  value: string;
  onValueChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
}

/**
 * A number with − and + either side, the reference's Cart Stepper: a
 * capsule well, the number rolling in from the side it came from, and a
 * "+1" floating off the control. The middle stays a real number input, so
 * typing, the arrow keys and the Field's label and errors all still work.
 */
export function Stepper({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  disabled,
  className,
  ...rest
}: StepperProps) {
  const input = useRef<HTMLInputElement>(null);
  const [bump, setBump] = useState<{ n: number; dir: 1 | -1 } | null>(null);

  const current = value.trim() === "" ? null : Number(value);
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  const next = (dir: 1 | -1) => clamp((current ?? (dir > 0 ? (min ?? 0) - step : (min ?? 0))) + dir * step);
  const canGo = (dir: 1 | -1) => !disabled && next(dir) !== current;

  const go = (dir: 1 | -1) => {
    if (!canGo(dir)) return;
    onValueChange(String(next(dir)));
    setBump((b) => ({ n: (b?.n ?? 0) + 1, dir }));
    /* The roll: the new number comes in from the side it moved toward.
       The Web Animations API, so the input is never remounted and keeps
       focus and caret. */
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      input.current?.animate(
        [
          { transform: `translateY(${dir > 0 ? 70 : -70}%)`, opacity: 0 },
          { transform: "translateY(0)", opacity: 1 },
        ],
        { duration: 240, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
      );
    }
  };

  const side =
    "hl-focusable flex size-8 shrink-0 items-center justify-center rounded-[6px] text-fg-secondary transition-[background-color,color,transform] duration-(--hl-duration-fast) hover:bg-raised hover:text-fg hover:shadow-raised active:scale-90 disabled:pointer-events-none disabled:opacity-40";

  return (
    <div
      className={cn(
        "relative flex h-10 items-center gap-1 rounded-control bg-field px-1 shadow-inset",
        /* The input draws no ring of its own; the capsule takes it. */
        "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand",
        disabled && "opacity-60",
        className,
      )}
    >
      <button type="button" aria-label="Decrease" tabIndex={-1} disabled={!canGo(-1)} onClick={() => go(-1)} className={side}>
        <Minus className="size-4" strokeWidth={1.9} />
      </button>
      <div className="min-w-0 flex-1 overflow-hidden">
        <input
          {...rest}
          ref={input}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onValueChange(e.target.value)}
          className="hl-tabular block h-8 w-full [appearance:textfield] bg-transparent text-center text-body font-medium text-fg outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      </div>
      <button type="button" aria-label="Increase" tabIndex={-1} disabled={!canGo(1)} onClick={() => go(1)} className={side}>
        <Plus className="size-4" strokeWidth={1.9} />
      </button>
      {bump && (
        <span
          key={bump.n}
          aria-hidden
          className={cn(
            "hl-float absolute -top-3 text-micro font-semibold",
            bump.dir > 0 ? "right-2 text-brand" : "left-2 text-fg-muted",
          )}
        >
          {bump.dir > 0 ? `+${step}` : `−${step}`}
        </span>
      )}
    </div>
  );
}
