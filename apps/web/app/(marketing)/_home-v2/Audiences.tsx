"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";

export type Audience = {
  slug: string;
  label: string;
  title: string;
  headline: string;
  subhead: string;
  fit: string[];
  /** A starting customer profile for this kind of seller, as the use-case page gives it. */
  profile: readonly { label: string; value: string }[];
};

/**
 * Built for how you sell (v2 home page): the four use cases as tabs. The words
 * come from `for/use-cases.ts` through the page, so this section and the
 * /for pages cannot drift apart. Nothing moves by itself: a visitor picks.
 */
export function Audiences({ items }: { items: Audience[] }) {
  const [on, setOn] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const a = items[on]!;

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next: number | undefined;
    if (e.key in keys) next = (on + keys[e.key]! + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next === undefined) return;
    e.preventDefault();
    setOn(next);
    (list.current!.children[next] as HTMLElement).focus();
  };

  return (
    <div className="aud">
      <div className="aut" role="tablist" aria-label="Who Huntloop is for" ref={list}>
        {items.map((it, i) => (
          <button
            key={it.slug}
            id={`au-t-${i}`}
            type="button"
            role="tab"
            aria-selected={i === on}
            aria-controls="au-p"
            tabIndex={i === on ? 0 : -1}
            onClick={() => setOn(i)}
            onKeyDown={onKeyDown}
          >
            <span className="tn mut">{String(i + 1).padStart(2, "0")}</span>
            {it.label}
          </button>
        ))}
      </div>
      <div className="aup" id="au-p" role="tabpanel" aria-labelledby={`au-t-${on}`} key={a.slug}>
        <div>
          <h3>{a.headline}</h3>
          <p className="sec">{a.subhead}</p>
          <Link href={`/for/${a.slug}`} className="aul">
            {a.title}
            <ArrowRight aria-hidden className="size-4" strokeWidth={1.8} />
          </Link>
        </div>
        <div className="auf">
          <ol>
            {a.fit.map((f, i) => (
              <li key={f} style={{ animationDelay: `${0.08 + i * 0.07}s` }}>
                <span className="tn mut">{String(i + 1).padStart(2, "0")}</span>
                {f}
              </li>
            ))}
          </ol>
          <div className="aup-p">
            <p className="aup-h" id={`au-pr-${on}`}>
              A starting profile
            </p>
            <dl aria-labelledby={`au-pr-${on}`}>
              {a.profile.map((p) => (
                <div key={p.label}>
                  <dt>{p.label}</dt>
                  <dd>{p.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
