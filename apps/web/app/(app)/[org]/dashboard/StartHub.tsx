"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronRight, ChevronUp, MoreHorizontal, X } from "lucide-react";
import { AssistantIcon, Menu } from "@huntloop/ui";
import type { BusinessOverview } from "@huntloop/db/business";

import type { BusinessView } from "../../../../lib/data/business";
import { BusinessCatalogue } from "../BusinessCatalogue";
import type { ResearchState, StartAction, StartMilestone } from "../../../../lib/data/start-hub";

/**
 * Home's first-run block and Onboarding Hub (redesign, screens 18–24).
 *
 * Four parts, each from real data: what Huntloop understood from the
 * website (or that it is still reading it), everything the company sells, starting actions in the order of
 * the objectives picked at sign-up, and milestones from `org_activation`.
 * Collapsing or dismissing is remembered on this device; it hides the hub,
 * never a feature, and every action here is also in the sidebar.
 *
 * Phone (design/mobile/AUDIT.md §4): a flat section on the page's edge, no
 * boxes inside it. The actions are rows between hairlines with a chevron, the
 * first marked by a blue bar; collapse and hide share one ⋯ with a 44px target.
 */
export function StartHub({
  org,
  actions,
  milestones,
  research,
  business,
  mayRead,
}: {
  org: string;
  actions: StartAction[];
  milestones: StartMilestone[];
  research: ResearchState;
  business: BusinessView;
  mayRead: boolean;
}) {
  const key = `hl:hub:${org}`;
  const [state, setState] = useState<"open" | "collapsed" | "dismissed" | null>(null);

  useEffect(() => {
    try {
      const v = localStorage.getItem(key);
      setState(v === "collapsed" || v === "dismissed" ? v : "open");
    } catch {
      setState("open");
    }
  }, [key]);

  const remember = (v: "open" | "collapsed" | "dismissed") => {
    setState(v);
    try {
      localStorage.setItem(key, v);
    } catch {
      /* not remembered */
    }
  };

  /* The first reading runs in the background after sign-up. Look for it, so
     the page fills in by itself; the loader stops saying "reading" after ten
     minutes, and with it this stops. */
  const router = useRouter();
  const waiting = research.kind === "reading";
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 8_000);
    return () => clearInterval(timer);
  }, [waiting, router]);

  const done = milestones.filter((m) => m.done).length;
  const allDone = milestones.length > 0 && done === milestones.length;
  if (state === null || state === "dismissed" || allDone) return null;
  const nextUp = milestones.find((m) => !m.done);

  return (
    <section
      aria-labelledby="start-hub"
      className="mb-section rounded-lg border border-line-subtle bg-surface max-lg:rounded-none max-lg:border-x-0 max-lg:border-b-0 max-lg:bg-transparent"
    >
      <header className="flex items-center gap-3 px-card py-3 max-lg:px-0">
        <div className="min-w-0 flex-1">
          <h2 id="start-hub" className="text-body font-semibold text-fg max-lg:text-[1.125rem]">
            Getting started
          </h2>
          {milestones.length > 0 && (
            <p className="text-caption text-fg-muted">
              {done} of {milestones.length} done
              {nextUp && state === "collapsed" ? ` · next: ${nextUp.label.toLowerCase()}` : ""}
            </p>
          )}
        </div>
        {milestones.length > 0 && (
          <span aria-hidden className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-hover @2xl:block">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((done / milestones.length) * 100)}%` }} />
          </span>
        )}
        <button
          type="button"
          onClick={() => remember(state === "open" ? "collapsed" : "open")}
          aria-expanded={state === "open"}
          aria-controls="start-hub-body"
          title={state === "open" ? "Collapse" : "Expand"}
          className={`${ICON} max-lg:hidden`}
        >
          {state === "open" ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          <span className="sr-only">{state === "open" ? "Collapse getting started" : "Expand getting started"}</span>
        </button>
        <button type="button" onClick={() => remember("dismissed")} title="Hide for good" className={`${ICON} max-lg:hidden`}>
          <X className="size-4" />
          <span className="sr-only">Hide getting started. Everything in it stays in the sidebar.</span>
        </button>
        <div className="lg:hidden">
          <Menu
            label="Getting started"
            align="end"
            trigger={(props) => (
              <button {...props} type="button" aria-label="Getting started options" className={`${ICON.replace("size-7", "size-11")} -mr-3`}>
                <MoreHorizontal className="size-5" />
              </button>
            )}
            items={[
              state === "open"
                ? { label: "Collapse", icon: ChevronUp, onSelect: () => remember("collapsed") }
                : { label: "Expand", icon: ChevronDown, onSelect: () => remember("open") },
              { label: "Hide for good (stays in the menu)", icon: X, onSelect: () => remember("dismissed") },
            ]}
          />
        </div>
      </header>

      {state === "open" && (
        <div id="start-hub-body" className="space-y-5 border-t border-line-subtle px-card py-4 max-lg:border-t-0 max-lg:px-0 max-lg:pt-0">
          {research.kind !== "none" && (
            <div className="rounded-md border border-ai-border bg-ai-surface px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-micro font-semibold tracking-label text-ai-text uppercase">
                <AssistantIcon aria-hidden className="size-3.5" />
                {research.kind === "understood" ? "Here's what I understood" : "Your company"}
              </p>
              {research.kind === "reading" && (
                <p className="mt-1 text-ui text-fg-secondary" role="status">
                  Reading {research.site ?? "your website"} in the background. You can start below. This fills in by
                  itself, usually in about a minute.
                </p>
              )}
              {research.kind === "not_read" && (
                <p className="mt-1 text-ui text-fg-secondary">
                  {research.site ?? "Your website"} hasn&rsquo;t been read, as you chose.{" "}
                  <Link href={`/${org}/settings/product`} className="text-brand-text hover:underline">
                    Say what you sell, or have it read
                  </Link>
                  , and matching gets much better.
                </p>
              )}
              {research.kind === "failed" && (
                <p className="mt-1 text-ui text-fg-secondary">
                  The website couldn&rsquo;t be read, so nothing was guessed.{" "}
                  <Link href={`/${org}/settings/product`} className="text-brand-text hover:underline">
                    Say what you sell in a sentence
                  </Link>{" "}
                  and matching gets much better.
                </p>
              )}
              {research.kind === "understood" && (
                <>
                  {research.overview ? (
                    <Understood overview={research.overview} />
                  ) : (
                    <p className="mt-1 text-ui text-fg">
                      <span className="font-medium">{research.name}</span>
                      {research.description ? `: ${research.description}` : ""}
                    </p>
                  )}
                  {!research.overview && research.points.length > 0 && (
                    <ul className="mt-1 list-disc pl-5 text-caption text-fg-secondary">
                      {research.points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-caption text-fg-muted">
                    Drafted from your website, so check it.{" "}
                    <Link href={`/${org}/assistant/knowledge`} className="text-brand-text hover:underline">
                      Review or fix it
                    </Link>
                  </p>
                </>
              )}
            </div>
          )}

          {research.kind === "understood" && <BusinessCatalogue org={org} view={business} mayRead={mayRead} />}

          {actions.length > 0 && (
            <div>
              <h3 className="text-micro font-semibold tracking-label text-fg-muted uppercase">Start with</h3>
              <ul className="hl-stagger mt-2 grid gap-2 @2xl:grid-cols-2 @4xl:grid-cols-3 max-lg:gap-x-8 max-lg:gap-y-0">
                {actions.map((a, i) => (
                  <li key={a.key}>
                    <Link
                      href={a.href}
                      className={[
                        "hl-lift hl-focusable block h-full rounded-md border px-3 py-2.5 transition-colors duration-(--hl-duration-fast)",
                        "max-lg:flex max-lg:items-center max-lg:gap-3 max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:px-0 max-lg:py-3",
                        i === 0
                          ? "border-brand-border bg-brand-surface hover:border-brand-vivid max-lg:-ml-(--hl-gutter) max-lg:border-l-2 max-lg:border-l-brand-vivid max-lg:pl-[calc(var(--hl-gutter)-2px)]"
                          : "border-line hover:border-brand-border hover:bg-hover",
                      ].join(" ")}
                    >
                      <span className="min-w-0 flex-1">
                        <span className={["block text-ui font-medium max-lg:text-base max-lg:font-semibold", i === 0 ? "text-brand-text" : "text-fg"].join(" ")}>{a.label}</span>
                        <span className="mt-0.5 block text-caption text-fg-muted">{a.description}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-faint lg:hidden" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {milestones.length > 0 && (
            <div>
              <h3 className="text-micro font-semibold tracking-label text-fg-muted uppercase">Milestones</h3>
              <ol className="mt-2 space-y-1.5">
                {milestones.map((m) => (
                  <li key={m.key} className="flex items-start gap-2.5 text-ui">
                    <span
                      aria-hidden
                      className={[
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border",
                        m.done ? "border-success-border bg-success-surface text-success-text" : "border-line-strong",
                      ].join(" ")}
                    >
                      {m.done && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className={m.done ? "text-fg-muted line-through" : "text-fg"}>
                      {m.label}
                      <span className="sr-only">{m.done ? " (done)" : " (not yet)"}</span>
                    </span>
                    {!m.done && m.key === nextUp?.key && (
                      <Link href={m.href} className="hl-focusable ml-auto shrink-0 rounded-sm text-caption text-brand-text hover:underline">
                        {m.next}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** The business in plain words, then the four things worth knowing about it. */
function Understood({ overview }: { overview: BusinessOverview }) {
  const facts = [
    ["Who buys", overview.customers],
    ["The problem they have", overview.problem],
    ["How the money comes in", overview.revenue],
    ["How it fits together", overview.together],
  ].filter((f): f is [string, string] => Boolean(f[1]));
  return (
    <>
      <p className="mt-1 max-w-4xl text-ui leading-prose text-fg">{overview.summary}</p>
      {facts.length > 0 && (
        <dl className="mt-3 grid gap-x-8 gap-y-3 @3xl:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-caption font-medium text-fg">{label}</dt>
              <dd className="mt-0.5 text-caption leading-prose text-fg-secondary">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

const ICON =
  "hl-focusable hl-hit flex size-7 shrink-0 items-center justify-center rounded-tile text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-nav-hover hover:text-fg";
