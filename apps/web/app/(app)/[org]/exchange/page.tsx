import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList, MessageSquarePlus } from "lucide-react";
import { Note, PageHeader } from "@huntloop/ui";
import { getExchangeQuotas, listMyNeeds } from "../../../../lib/data/exchange";
import { canWrite, currentViewer } from "../../../../lib/data/membership";
import { exchangeMetadata, isExchangeEnabled } from "../../../../lib/exchange/flag";
import { formatMoney, placeLabel, STATUS_LABEL, timelineLabel, visibilityLabel } from "../../../../lib/exchange/format";
import { documentTitle } from "../../../../lib/navigation/registry";
import { NewRequest } from "./NewRequest";

/** My requests: what this workspace has asked the Exchange for, and how many suppliers each has been matched with. */
export default async function ExchangeRequestsPage({ params }: { params: Promise<{ org: string }> }) {
  if (!isExchangeEnabled()) notFound();
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const [{ data: needs, source }, { data: quotas }] = await Promise.all([listMyNeeds(org), getExchangeQuotas(org)]);
  const writable = canWrite(viewer);
  const open = quotas.find((q) => q.metric === "needs_open");

  return (
    <div className="c-page">
      <PageHeader title="Exchange" description="Say what you need. See who can supply it." />
      {source !== "live" && (
        <div className="mb-[18px]">
          <Note tone="info">There is no database on this deployment, so there are no requests to show.</Note>
        </div>
      )}

      {needs.length === 0 ? (
        <div className="c-card flex flex-col items-center gap-3.5 !px-6 !py-16 text-center max-md:!py-10">
          <span aria-hidden className="c-gi" data-size="64" style={{ background: "var(--hl-tile-1)" }}>
            <MessageSquarePlus className="size-9" strokeWidth={1.9} />
          </span>
          <h2 className="c-t2">Ask for something</h2>
          <p className="c-body c-sec max-w-[40ch]">Describe it in a sentence. A few questions follow, then matching suppliers appear here.</p>
          {writable ? <NewRequest org={org} big /> : <p className="c-sm c-sec">Your role can look at requests but not make one.</p>}
        </div>
      ) : (
        <section aria-labelledby="requests">
          <div className="mb-3.5 flex items-center gap-3">
            <h2 id="requests" className="c-t3">
              My requests
            </h2>
            <span className="ml-auto" />
            {writable && <NewRequest org={org} />}
          </div>
          <div className="c-list">
            {needs.map((n) => {
              const facts = [
                n.quantity !== null ? `${n.quantity.toLocaleString("en")}${n.unit ? ` ${n.unit}` : ""}` : null,
                formatMoney(n.budgetMax, n.currency) && `up to ${formatMoney(n.budgetMax, n.currency)}`,
                placeLabel(n.country),
                timelineLabel(n.timeline),
              ].filter(Boolean);
              return (
                <Link key={n.id} href={`/${org}/exchange/requests/${n.id}`} className="c-li hl-focusable">
                  <span aria-hidden className="c-gi" style={{ background: "var(--hl-tile-1)" }}>
                    <ClipboardList className="size-[18px]" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{n.summary}</span>
                    <span className="c-sm c-sec block">{[n.categoryPath ?? "No category", ...facts].join(", ")}</span>
                  </span>
                  <span className="c-sm c-sec shrink-0 text-right max-md:hidden">
                    <span className="block">
                      {!n.matchingEnabled ? "Matching isn’t open yet" : n.matches === 0 ? "None matched yet" : `${n.matches} ${n.matches === 1 ? "match" : "matches"}${n.shortlisted ? `, ${n.shortlisted} shortlisted` : ""}`}
                    </span>
                    <span className="block">
                      {STATUS_LABEL[n.status] ?? n.status}, {visibilityLabel(n.visibility).toLowerCase()}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {open && (
        <p className="c-gf">
          {open.used} of {open.quota} open requests in use.
        </p>
      )}
    </div>
  );
}

export const generateMetadata = exchangeMetadata(documentTitle("exchange"));
