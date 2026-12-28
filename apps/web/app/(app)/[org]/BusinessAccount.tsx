import type { ReactNode } from "react";
import type { BusinessOverview } from "@huntloop/db/business";

/**
 * The customer's business explained back to them: what kind of company it is,
 * how it works, who it serves and why they come, and what sets it apart. One
 * component for Home and Business knowledge, so both tell the same story.
 */
export function BusinessAccount({ name, overview: o }: { name: string; overview: BusinessOverview }) {
  return (
    <>
      <p className="text-body font-semibold text-fg">
        {name}
        {o.field && <span className="block text-ui font-medium text-fg-secondary">{o.field}</span>}
      </p>
      <p className="mt-2 max-w-4xl text-ui leading-prose text-fg">{o.summary}</p>
      <dl className="mt-4 grid gap-x-8 gap-y-4 @3xl:grid-cols-2">
        <Part label="How it works">{o.howItWorks}</Part>
        <Part label="How the products fit together">{o.together}</Part>
        <Part label="Who it serves, and what they come for" wide>
          {o.audiences.length > 0 ? <Points items={o.audiences.map((a) => [a.who, a.need])} /> : o.customers}
        </Part>
        <Part label="What sets it apart" wide>
          {o.different.length > 0 && <Points items={o.different.map((d) => [d.name, d.meaning])} />}
        </Part>
        <Part label="The problem it solves">{o.problem}</Part>
        <Part label="How it earns money">{o.revenue}</Part>
      </dl>
    </>
  );
}

function Part({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={wide ? "@3xl:col-span-2" : ""}>
      <dt className="text-caption font-medium text-fg-muted">{label}</dt>
      <dd className="mt-1 text-ui leading-prose text-fg-secondary">{children}</dd>
    </div>
  );
}

/** A named point and what it means, two to a row where there is room. */
export function Points({ items }: { items: [string, string][] }) {
  return (
    <ul className="grid gap-x-8 gap-y-3 @3xl:grid-cols-2">
      {items.map(([name, meaning]) => (
        <li key={name}>
          <span className="block font-medium text-fg">{name}</span>
          {meaning}
        </li>
      ))}
    </ul>
  );
}
