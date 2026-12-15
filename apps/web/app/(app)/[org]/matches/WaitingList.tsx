"use client";

import { useState, useTransition } from "react";
import { Button, Card, CardBody, CardHeader, FormMessage, Select } from "@huntloop/ui";
import { Plus } from "lucide-react";
import { MAX_READ_AT_ONCE, RUNS_PER_READ } from "@huntloop/db/depth";
import type { CampaignTarget } from "../../../../lib/data/outreach";
import type { ReadCost, Waiting } from "../../../../lib/data/waiting";
import { addCompaniesAction, readCompaniesAction } from "./actions";

const dollars = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n: number) => n.toLocaleString("en-US");
const FIRST = 10;

type Result = { ok: true; message?: string } | { ok: false; error: string };

/**
 * Everyone else Huntloop has, sorted by fit without AI. From here a person can
 * take the list as it is, put it in a campaign, or pay to have some read.
 */
export function WaitingList({
  org,
  waiting,
  campaigns,
  cost,
  live,
  canWrite,
}: {
  org: string;
  waiting: Waiting;
  campaigns: CampaignTarget[];
  cost: ReadCost;
  live: boolean;
  canWrite: boolean;
}) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [campaign, setCampaign] = useState("");
  const [all, setShowAll] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, start] = useTransition();
  const { companies, counts } = waiting;
  const rows = all ? companies : companies.slice(0, FIRST);
  const ids = companies.filter((c) => chosen.has(c.id)).map((c) => c.id);
  const everyRow = rows.every((c) => chosen.has(c.id));
  const tooMany = ids.length > MAX_READ_AT_ONCE;
  const usable = canWrite && live;
  const total = counts.likely + counts.possible;

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const run = (act: () => Promise<Result>) =>
    start(async () => {
      const res = await act();
      setResult(res.ok ? { ok: true, message: res.message } : { ok: false, error: res.error });
      if (res.ok) setChosen(new Set());
    });

  return (
    <Card id="list">
      <CardHeader
        title="More companies that fit"
        description={
          `Sorted by what they do, where they are and how big they are. No AI used. ` +
          `${num(counts.likely)} look right, ${num(counts.possible)} might` +
          (counts.unlikely ? `, ${num(counts.unlikely)} don't fit` : "") +
          (waiting.truncated ? ", among the newest 10,000." : ".")
        }
        actions={
          usable ? (
            <a href={`/${org}/matches/export`} download className="hl-focusable rounded-sm text-ui text-brand-text hover:underline">
              Download all
            </a>
          ) : undefined
        }
      />
      <CardBody className="space-y-4">
        <ul className="space-y-3">
          {rows.map((c) => (
            <li key={c.id}>
              <label className="flex items-start gap-3">
                {usable && (
                  <input
                    type="checkbox"
                    className="hl-focusable mt-1 size-4 shrink-0 accent-brand"
                    checked={chosen.has(c.id)}
                    disabled={pending}
                    onChange={() => toggle(c.id)}
                  />
                )}
                <span className="min-w-0">
                  <span className="text-ui font-medium text-fg">{c.name}</span>{" "}
                  <span className="text-caption text-fg-muted">{[c.domain, c.industry, c.place].filter(Boolean).join(" · ")}</span>
                  <span className="block text-caption text-fg-secondary">{c.why}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-2">
          {companies.length > FIRST && (
            <Button size="sm" variant="ghost" onClick={() => setShowAll(!all)}>
              {all ? "Show fewer" : `Show ${companies.length}${total > companies.length ? ` of ${num(total)}` : ""}`}
            </Button>
          )}
          {usable && (
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => setChosen(everyRow ? new Set() : new Set(rows.map((c) => c.id)))}
            >
              {everyRow ? "Clear" : `Select these ${rows.length}`}
            </Button>
          )}
        </div>

        {usable && ids.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Put them in a campaign"
              className="w-auto min-w-48"
              value={campaign}
              disabled={pending}
              onChange={(e) => setCampaign(e.target.value)}
            >
              <option value="">No campaign</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id} disabled={!c.sendable}>
                  {c.name}
                  {c.sendable ? "" : " (no email step yet)"}
                </option>
              ))}
            </Select>
            <Button
              variant="primary"
              icon={Plus}
              disabled={pending}
              onClick={() => run(() => addCompaniesAction(org, { companyIds: ids, campaignId: campaign || null }))}
            >
              {pending ? "Working…" : `Add ${ids.length}`}
            </Button>
            <Button variant="secondary" disabled={pending || tooMany} onClick={() => run(() => readCompaniesAction(org, { companyIds: ids }))}>
              {tooMany ? `AI reads up to ${MAX_READ_AT_ONCE} at a time` : `Have AI read ${ids.length}`}
            </Button>
            {!tooMany && (
              <p className="basis-full text-caption text-fg-muted">
                Adding is free. Reading uses {ids.length * RUNS_PER_READ} AI runs, about {dollars(ids.length * cost.cents)}
                {cost.measured ? " at your average so far." : ". That is an estimate until you have runs of your own."}
              </p>
            )}
            {campaign && (
              <p className="basis-full text-caption text-fg-muted">
                Where no address is on file, Huntloop looks for a person there once, which uses data credits.
              </p>
            )}
          </div>
        )}
        <FormMessage result={result} />
        {companies.some((c) => c.openData) && (
          <p className="text-caption text-fg-muted">
            Some listings are from{" "}
            <a
              href="https://overturemaps.org"
              target="_blank"
              rel="noopener noreferrer"
              className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
            >
              Overture Maps Foundation
            </a>
            .
          </p>
        )}
      </CardBody>
    </Card>
  );
}
