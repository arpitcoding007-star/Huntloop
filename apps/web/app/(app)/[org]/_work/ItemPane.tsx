"use client";

import Link from "next/link";
import { useState } from "react";
import { MessageSquarePlus, Pencil } from "lucide-react";
import { Button, ClaimBadge, Modal, PriorityWord } from "@huntloop/ui";
import type { NeedsYouItem } from "../../../../lib/data/needs-you";
import { headlineFor } from "../../../../lib/needs-you/headline";
import { Later } from "./Later";
import { LogTouch } from "./LogTouch";
import type { Result } from "./types";

/** Anything that is not a message: what it is, why it is here, and what to do about it. */
export function ItemPane({ org, item, canWrite, canAsk, onResult, onDone }: { org: string; item: NeedsYouItem; canWrite: boolean; canAsk: boolean; now: string; onResult: (r: Result) => void; onDone: (r: Result) => void }) {
  const [logging, setLogging] = useState(false);
  const opportunity = item.opportunityId ? `/${org}/opportunities/${item.opportunityId}` : null;
  const reachable = Boolean(item.context && opportunity);
  const whyNow = item.context?.whyNow ?? null;
  const buyer = item.context?.buyer ?? null;
  return (
    <>
      <header>
        <p className="c-body c-sec flex items-center gap-2">
          {item.label}
          {item.priority && item.group !== "workspace" && item.label.toLowerCase() !== item.priority && <PriorityWord priority={item.priority} />}
        </p>
        <h2 className="c-t2 mt-1">{headlineFor(item)}</h2>
      </header>
      <article className="c-card flex flex-col gap-3">
        <p className="c-body">{item.why}</p>
        {whyNow && (
          <p className="c-body c-sec">
            {whyNow} {/* PANEL-103: a model wrote that. */}
            <span className="ml-1 inline-flex align-middle">
              <ClaimBadge kind="inference" />
            </span>
          </p>
        )}
      </article>
      {item.context && opportunity && (
        <div className="c-list">
          <Link href={`${opportunity}#decision-makers`} className="c-li hl-focusable">
            <span aria-hidden data-round className="c-mk">
              {buyer
                ? buyer.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? "")
                    .join("")
                : "?"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{buyer ? buyer.name : "No contact yet"}</span>
              <span className="c-sm c-sec block truncate">{buyer ? (buyer.title ?? "Their title isn’t on file") : "Find someone to write to"}</span>
            </span>
          </Link>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" size="lg" href={item.href} linkComponent={Link}>
          {canWrite ? item.actionLabel : "Open"}
        </Button>
        {canAsk && reachable && (
          <Button size="lg" icon={Pencil} href={`${opportunity}?ask=write#ask`} linkComponent={Link}>
            Write a message
          </Button>
        )}
        {canWrite && reachable && (
          <Button size="lg" icon={MessageSquarePlus} onClick={() => setLogging(true)}>
            Log a touch
          </Button>
        )}
        <Later org={org} itemKey={item.key} title={item.title} onDone={onDone} />
      </div>
      {item.opportunityId && (
        <Modal open={logging} onClose={() => setLogging(false)} title="Log a touch">
          <LogTouch
            org={org}
            opportunityId={item.opportunityId}
            company={item.title}
            onDone={(res) => {
              setLogging(false);
              onResult(res);
            }}
            onCancel={() => setLogging(false)}
          />
        </Modal>
      )}
    </>
  );
}
