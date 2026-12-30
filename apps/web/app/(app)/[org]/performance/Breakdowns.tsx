"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, CardBody, CardHeader, RangeBar, Tabs } from "@huntloop/ui";
import { ChevronDown, ChevronRight, Download } from "lucide-react";
import type { BreakdownKey, Segment } from "../../../../lib/performance/compute";

/**
 * Where replies come from — the cohort split five ways, each number one click
 * from the companies behind it.
 *
 * The range beside a rate is its 95% interval. It is shown because "40%" from
 * five companies and "40%" from two hundred are different claims, and the
 * table is where a reader would otherwise compare them as equals.
 */

const TABS: { key: BreakdownKey; label: string }[] = [
  { key: "channel", label: "First channel" },
  { key: "source", label: "Source" },
  { key: "trigger", label: "Trigger" },
  { key: "priority", label: "Priority" },
  { key: "owner", label: "Owner" },
  { key: "product", label: "Product" },
];

const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);

export function Breakdowns({
  org,
  breakdowns,
  focus,
  csvHref,
}: {
  org: string;
  breakdowns: Record<BreakdownKey, Segment[]>;
  /** Open on this breakdown — e.g. from an insight's "See the numbers". */
  focus?: BreakdownKey;
  /** The export, in the card's header like every other card's CSV link. */
  csvHref?: string;
}) {
  /* Product only once there is a product to split by — a tab whose one row is
     "No product" says nothing. */
  const tabs = TABS.filter((t) => t.key !== "product" || breakdowns.product.some((s) => s.key !== "none"));
  const [tab, setTab] = useState<BreakdownKey>(focus ?? "channel");
  const [open, setOpen] = useState<string | null>(null);
  const rows = breakdowns[tab];
  /* One scale for the split, up to the widest range in it, so small groups still fit. */
  const max = Math.min(1, Math.ceil(Math.max(0.1, ...rows.map((s) => s.interval?.[1] ?? 0)) * 10) / 10);

  return (
    <Card flush id="breakdowns">
      <CardHeader
        title="Where replies come from"
        description="Companies first contacted in this period, split by what they had in common. The dot is the reply rate and the band is where it could really be: a wide band means a small group."
        actions={
          csvHref && (
            <a
              href={csvHref}
              className="hl-focusable hl-hit inline-flex items-center gap-1 rounded-sm text-caption text-fg-muted hover:text-fg-secondary"
            >
              <Download className="size-3" strokeWidth={1.75} /> CSV
            </a>
          )
        }
      />
      <CardBody className="space-y-3">
        {/* One row that scrolls on a phone: wrapped, "Owner" sat alone on a
            second line under the other four. */}
        <Tabs
          label="Split by"
          items={tabs}
          value={tab}
          onChange={(k) => {
            setTab(k);
            setOpen(null);
          }}
        />

        {rows.length === 0 ? (
          <p className="text-ui text-fg-muted">
            Nobody was first contacted in this period, so there is nothing to split yet.
          </p>
        ) : (
          <div role="tabpanel" className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-ui">
              <thead>
                <tr className="border-b border-line-subtle text-left text-caption text-fg-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">Group</th>
                  <th scope="col" className="w-[34%] py-2 pr-5 font-medium">Reply rate, 0 to {pct(max)}</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium"><span className="sr-only">Reply rate</span></th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Contacted</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Replied</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Meetings</th>
                  <th scope="col" className="py-2 text-right font-medium">Won</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const expanded = open === s.key;
                  return (
                    <SegmentRow
                      key={s.key}
                      org={org}
                      segment={s}
                      max={max}
                      expanded={expanded}
                      onToggle={() => setOpen(expanded ? null : s.key)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function SegmentRow({
  org,
  segment: s,
  max,
  expanded,
  onToggle,
}: {
  org: string;
  segment: Segment;
  max: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr>
        <td className="py-2 pr-3">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="hl-focusable inline-flex items-center gap-1 rounded-sm text-left text-fg capitalize hover:text-brand-text"
          >
            {expanded ? (
              <ChevronDown className="size-3.5 shrink-0" strokeWidth={1.75} />
            ) : (
              <ChevronRight className="size-3.5 shrink-0" strokeWidth={1.75} />
            )}
            {s.label}
          </button>
        </td>
        <td className="py-2 pr-5">
          <RangeBar value={s.replyRate} range={s.interval} max={max} />
        </td>
        <td className="hl-tabular py-2 pr-3 text-right whitespace-nowrap text-fg">
          <span className="font-semibold">{pct(s.replyRate)}</span>
          {s.interval && (
            <span className="ml-1.5 text-caption text-fg-muted">
              {pct(s.interval[0])}–{pct(s.interval[1])}
            </span>
          )}
        </td>
        <td className="hl-tabular py-2 pr-3 text-right text-fg-secondary">{s.contacted}</td>
        <td className="hl-tabular py-2 pr-3 text-right text-fg-secondary">{s.replied}</td>
        <td className="hl-tabular py-2 pr-3 text-right text-fg-secondary">{s.meetings}</td>
        <td className="hl-tabular py-2 text-right text-fg-secondary">{s.won}</td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7} className="pb-3 pl-5">
            <ul className="flex flex-wrap gap-x-3 gap-y-1">
              {s.companies.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/${org}/opportunities/${c.id}`}
                    className="hl-focusable rounded-sm text-caption text-fg-secondary underline decoration-line-strong underline-offset-2 hover:text-fg"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
              {s.contacted > s.companies.length && (
                <li className="text-caption text-fg-muted">and {s.contacted - s.companies.length} more</li>
              )}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}
