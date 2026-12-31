import { useId, type ReactNode } from "react";
import { cn } from "../utils/cn";

/** A list with its name above it and, when it needs one, a line under it: how Settings and sheets are made. */
export function Group({ title, note, actions, children, id, className, plain = false }: { title?: ReactNode; note?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string; className?: string; plain?: boolean }) {
  return (
    <section id={id} className={cn("scroll-mt-6", className)}>
      {title && (
        <div className="flex items-end justify-between gap-3">
          <h2 className="c-gl">{title}</h2>
          {actions && <div className="pr-2 pb-1.5">{actions}</div>}
        </div>
      )}
      {plain ? children : <div className="c-list">{children}</div>}
      {note && <p className="c-gf">{note}</p>}
    </section>
  );
}

/** A choice that is on or off, and applies as it is pressed. */
export function SwitchRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
  id,
}: {
  label: string;
  hint?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
  id?: string;
}) {
  const own = useId();
  const inputId = id ?? own;
  return (
    <div data-row="" className="c-fld !min-h-[62px]">
      <label htmlFor={inputId} className="!w-auto min-w-0 !flex-1">
        <span className="block">{label}</span>
        {hint && (
          <span id={`${inputId}-hint`} className="c-sm c-sec block font-normal">
            {hint}
          </span>
        )}
      </label>
      <input id={inputId} type="checkbox" role="switch" aria-label={label} aria-describedby={hint ? `${inputId}-hint` : undefined} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="shrink-0" />
    </div>
  );
}

/** One of a few, each with a line about it. */
export function ChoiceRow({ name, value, label, hint, checked, disabled, onChange, children }: { name: string; value: string; label: string; hint?: ReactNode; checked: boolean; disabled?: boolean; onChange: () => void; children?: ReactNode }) {
  const id = useId();
  return (
    <label data-row="" className="c-li c-li-hover cursor-pointer has-disabled:cursor-default has-disabled:opacity-60">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {hint && (
          <span id={id} className="c-sm c-sec block">
            {hint}
          </span>
        )}
        {children}
      </span>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={onChange} aria-label={label} aria-describedby={hint ? id : undefined} className="c-ck" />
    </label>
  );
}
