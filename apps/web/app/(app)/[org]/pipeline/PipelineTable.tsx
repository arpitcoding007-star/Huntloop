"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { DataTable, PriorityBadge, type Column } from "@huntloop/ui";
import type { Assignment } from "../../../../lib/data/team";
import type { PipelineExtra } from "../../../../lib/data/pipeline";
import { useRememberList } from "../../../../lib/record-pager";

/* The board's order, so "sort by stage" reads left to right as the board does. */
const STAGE_ORDER = ["discovered", "researching", "qualified", "assigned", "contacted", "replied", "meeting", "proposal", "won", "lost", "archived"];
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Pipeline as a table (design/navigation/PLAN.md D-6): the same opportunities
 * as the board, one row each, sortable by company, stage, owner, value and
 * next step. For a long pipeline, where a board is a lot of scrolling
 * sideways. Moving a deal between stages stays on the board and on the
 * opportunity, where the reason is asked for.
 */
export function PipelineTable({
  org,
  opportunities,
  extras,
}: {
  org: string;
  opportunities: Assignment[];
  extras: Record<string, PipelineExtra>;
}) {
  const [sort, setSort] = useState<{ key: string; direction: "asc" | "desc" }>({ key: "stage", direction: "asc" });

  const rows = useMemo(() => {
    const dir = sort.direction === "asc" ? 1 : -1;
    const value = (o: Assignment) => extras[o.id]?.valueCents ?? -1;
    const due = (o: Assignment) => extras[o.id]?.nextStepDueAt ?? "9999";
    return [...opportunities].sort((a, b) => {
      switch (sort.key) {
        case "company":
          return a.company.localeCompare(b.company) * dir;
        case "owner":
          return (a.ownerName ?? "~").localeCompare(b.ownerName ?? "~") * dir;
        case "value":
          return (value(a) - value(b)) * dir;
        case "next":
          return due(a).localeCompare(due(b)) * dir;
        default:
          return (STAGE_ORDER.indexOf(a.status) - STAGE_ORDER.indexOf(b.status)) * dir;
      }
    });
  }, [opportunities, extras, sort]);

  /* Previous / next on an opportunity walks this order too. */
  useRememberList("opportunities", rows.map((o) => o.id));

  const columns: Column<Assignment>[] = [
    {
      key: "company",
      header: "Company",
      sortable: true,
      render: (o) => (
        <Link href={`/${org}/opportunities/${o.id}`} className="hl-focusable rounded-sm font-medium text-fg hover:underline">
          {o.company}
        </Link>
      ),
    },
    { key: "priority", header: "Priority", render: (o) => <PriorityBadge priority={o.priority} reason={o.priorityReason} /> },
    { key: "stage", header: "Stage", sortable: true, render: (o) => label(o.status) },
    { key: "owner", header: "Owner", sortable: true, render: (o) => (o.ownerIsYou ? "You" : (o.ownerName ?? "Unassigned")) },
    {
      key: "value",
      header: "Value",
      align: "right",
      sortable: true,
      render: (o) => {
        const cents = extras[o.id]?.valueCents;
        return cents ? <span className="hl-tabular">{Math.round(cents / 100).toLocaleString("en-US")}</span> : <span className="text-fg-faint">–</span>;
      },
    },
    {
      key: "next",
      header: "Next step",
      sortable: true,
      render: (o) => {
        const x = extras[o.id];
        if (!x?.nextStep) return <span className="text-fg-faint">–</span>;
        return (
          <span>
            {x.nextStep}
            {x.nextStepDueAt && <span className="ml-1.5 text-caption text-fg-muted">due {x.nextStepDueAt.slice(0, 10)}</span>}
          </span>
        );
      },
    },
  ];

  return <DataTable rows={rows} columns={columns} rowKey={(o) => o.id} sort={sort} onSortChange={setSort} />;
}
