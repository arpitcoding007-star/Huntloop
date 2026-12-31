import { ExternalLink } from "lucide-react";
import type { NextAction } from "../../../../../lib/needs-you/next-action";
import { DealValue } from "./DealValue";
import { NextStepBar } from "./NextStepBar";

/** The deal itself: what it is worth, what happens next, and where they are. */
export function DealSection({
  org,
  opportunityId,
  cents,
  action,
  nextStep,
  website,
  canWrite,
}: {
  org: string;
  opportunityId: string;
  cents: number | null;
  action: NextAction;
  nextStep: { text: string; dueAt: string | null } | null;
  website: string;
  canWrite: boolean;
}) {
  return (
    <section>
      <h3 className="c-gl">Deal</h3>
      <div className="c-list">
        <DealValue org={org} opportunityId={opportunityId} cents={cents} canWrite={canWrite} />
        <NextStepBar org={org} opportunityId={opportunityId} action={action} nextStep={nextStep} canWrite={canWrite} />
        <div className="c-fld">
          <span className="c-l">Website</span>
          <a href={`https://${website}`} target="_blank" rel="noopener noreferrer" className="hl-focusable inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-sm px-2 text-brand-text hover:underline">
            <span className="truncate">{website}</span>
            <ExternalLink aria-hidden className="size-4 shrink-0" strokeWidth={2} />
          </a>
        </div>
      </div>
    </section>
  );
}
