"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Gauge } from "lucide-react";
import { getUsageAction } from "./shell-actions";
import type { UsageRow } from "../../../lib/data/usage";
import { usageLevel } from "../../../lib/usage-level";

/**
 * The top bar's usage chip and popover (redesign, screen 53).
 *
 * The chip shows the one limit already in the shell's chrome (opportunities,
 * the unit of the product), as what is left. The popover reads every plan
 * limit when it opens, from the same counters enforcement reads, and names
 * the one closest to running out. Absent, not "0 left", when the plan is
 * unlimited or the count is unknown.
 */
export function UsageChip({
  org,
  quota,
  planLabel,
}: {
  org: string;
  quota: { label: string; used: number; limit: number } | null;
  planLabel: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<UsageRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setFailed(false);
    getUsageAction(org)
      .then((r) => {
        if (!live) return;
        if (r) setRows(r.rows);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, org]);

  if (!quota) return null;
  const left = Math.max(0, quota.limit - quota.used);
  const tight = quota.used / quota.limit >= 0.8;

  const limited = (rows ?? []).filter((r) => r.readable && r.limit !== null && r.limit > 0 && r.used !== null);
  const closest = limited.length
    ? limited.reduce((a, b) => ((a.used ?? 0) / (a.limit ?? 1) >= (b.used ?? 0) / (b.limit ?? 1) ? a : b))
    : null;

  return (
    <div ref={box} className="relative max-md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={[
          "hl-focusable mr-1 inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-control border px-2.5 text-caption transition-colors duration-(--hl-duration-fast)",
          open ? "border-brand-border text-brand-text" : "border-line text-fg-secondary hover:bg-nav-hover hover:text-fg",
        ].join(" ")}
      >
        <Gauge aria-hidden className={["size-3.5", tight ? "text-warning" : ""].join(" ")} />
        <span className="font-medium tabular-nums">{left.toLocaleString()}</span>
        <span className="text-fg-muted">{quota.label.toLowerCase()} left</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="This month's usage"
          className="fixed top-[calc(var(--hl-topbar-h)+8px)] right-2 z-(--hl-z-popover) w-[340px] rounded-lg border border-line bg-surface p-4 shadow-lg"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-ui font-semibold text-fg">This month</span>
            <span className="text-caption text-fg-muted">Resets on the 1st{planLabel ? ` · ${planLabel}` : ""}</span>
          </div>

          {failed ? (
            <p className="mt-3 text-ui text-fg-secondary">Usage couldn&rsquo;t be read just now.</p>
          ) : rows === null ? (
            <div className="mt-3 space-y-3" aria-busy>
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-8 animate-pulse rounded bg-hover" />
              ))}
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {rows
                .filter((r) => r.metric !== "seats")
                .map((r) => {
                  const level = usageLevel(r.used, r.limit, r.readable);
                  const share = r.readable && r.limit && r.used !== null ? Math.min(1, r.used / r.limit) : null;
                  return (
                    <li key={r.metric}>
                      <div className="flex items-center justify-between gap-2 text-ui">
                        <span className="text-fg">{r.label}</span>
                        <span className="tabular-nums text-fg-muted">
                          {!r.readable ? "Unknown" : r.limit === null ? "Unlimited" : r.limit === 0 ? "Needs a paid plan" : `${r.used ?? 0} / ${r.limit}`}
                        </span>
                      </div>
                      {share !== null && (
                        <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-hover">
                          <span
                            className={`block h-full rounded-full ${level === "at" ? "bg-danger" : level === "near" ? "bg-warning" : "bg-brand"}`}
                            style={{ width: `${Math.round(share * 100)}%` }}
                          />
                        </span>
                      )}
                    </li>
                  );
                })}
            </ul>
          )}

          {closest && usageLevel(closest.used, closest.limit, true) !== "ok" && (
            <p className="mt-3 border-t border-line-subtle pt-3 text-caption text-fg-secondary">
              {closest.label} will run out first. When a limit is reached, that action waits until the 1st or a plan change.
            </p>
          )}

          <div className="mt-3 flex items-center justify-between gap-2">
            <Link
              href={`/${org}/settings/usage`}
              onClick={() => setOpen(false)}
              className="hl-focusable rounded-sm text-ui text-brand-text hover:underline"
            >
              See usage &amp; activity
            </Link>
            <Link
              href={`/${org}/settings#usage`}
              onClick={() => setOpen(false)}
              className="hl-focusable rounded-md border border-line px-2.5 py-1 text-ui text-fg hover:bg-hover"
            >
              Ask for more
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
