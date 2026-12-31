import Link from "next/link";
import type { ReactNode } from "react";
import { UserRound } from "lucide-react";
import { MIN_FOR_PERCENT } from "@huntloop/ui";
import { MIN_SEGMENT, type Performance } from "../../../../lib/performance/compute";

/**
 * What the last months say, one sentence and one picture each (design/calm/
 * mock/2). Every card is worked out from the workspace's own records, and a
 * card with nothing behind it is not shown. None of them claims more than the
 * count allows: a percentage needs ten to compare with, and a channel with too
 * few tries is said to have too few.
 */
export function Stories({ org, month, quarter, comparable }: { org: string; month: Performance; quarter: Performance; comparable: boolean }) {
  const cards: ReactNode[] = [];

  const [now, before] = [month.funnel.contacted, month.previousFunnel.contacted];
  if (now + before > 0) {
    const change = before >= MIN_FOR_PERCENT ? Math.round(((now - before) / before) * 100) : null;
    const known = comparable || before > 0;
    const most = Math.max(now, before);
    cards.push(
      <Story
        key="outreach"
        kind="Outreach"
        title={!known || now === before ? `You started ${count(now)} ${now === 1 ? "conversation" : "conversations"}.` : change === null ? `You started ${count(Math.abs(now - before))} ${now > before ? "more" : "fewer"} conversations.` : `You started ${Math.abs(change)}% ${change > 0 ? "more" : "fewer"} conversations.`}
        text={`${now} ${now === 1 ? "company" : "companies"} contacted in the last 30 days${known ? (now === before ? ", the same as before." : `, ${now > before ? "up" : "down"} from ${before}.`) : "."}`}
        href={`/${org}/performance`}
        action="Open Performance"
      >
        <div className="flex flex-col gap-2.5">
          {([["Last 30 days", now, "var(--hl-brand-vivid)"], ...(known ? [["30 before", before, "var(--hl-chart-prev)"] as const] : [])] as const).map(([label, value, color]) => (
            <div key={label} className="flex items-center gap-3">
              <span className="c-sm c-sec w-24 shrink-0">{label}</span>
              <i aria-hidden className="h-[26px] rounded-[8px]" style={{ background: color, width: `${(value / most) * 56}%` }} />
              <b className="c-body hl-tabular font-semibold">{value}</b>
            </div>
          ))}
        </div>
      </Story>,
    );
  }

  const ended = [...quarter.reasons.lost, ...quarter.reasons.disqualified];
  const total = ended.reduce((n, r) => n + r.count, 0);
  const top = [...ended].sort((a, b) => b.count - a.count)[0];
  if (top) {
    const others = ended.filter((r) => r.key !== top.key && r.count === top.count).length;
    cards.push(
      <Story
        key="ended"
        kind="Why deals end"
        title={others > 0 ? "No one reason ends your deals." : `${sentence(count(top.count))} ${top.count === 1 ? "deal" : "deals"} ended ${REASON[top.key] ?? `with “${top.label}”`}.`}
        text={others > 0 ? `${total} ${total === 1 ? "deal" : "deals"} ended in the last 90 days, for ${ended.length} different reasons.` : (NOTE[top.key] ?? "The reason was given when the deal was closed.")}
        href={`/${org}/pipeline`}
        action="See the pipeline"
      >
        <div aria-hidden className="flex gap-2">
          {total <= 12 ? Array.from({ length: total }, (_, i) => <i key={i} className="h-[54px] flex-1 rounded-[14px]" style={{ background: i < top.count ? "var(--hl-brand-vivid)" : "var(--hl-btn-neutral)" }} />) : <span className="c-bar flex-1 !h-[54px] !rounded-[14px]"><i style={{ width: `${(top.count / total) * 100}%`, borderRadius: 0 }} /></span>}
        </div>
        <p className="c-sm c-sec mt-2">
          {top.count} of the {total} {total === 1 ? "deal" : "deals"} that ended
        </p>
      </Story>,
    );
  }

  const channels = quarter.breakdowns.channel.filter((c) => c.contacted > 0);
  const silent = channels.filter((c) => c.replied === 0).sort((a, b) => b.contacted - a.contacted)[0];
  const best = channels.filter((c) => c.contacted >= MIN_SEGMENT && c.replied > 0).sort((a, b) => (b.replyRate ?? 0) - (a.replyRate ?? 0))[0];
  if (silent) {
    cards.push(
      <Story
        key="channel"
        kind="Channels"
        title={`${silent.label} hasn’t brought a reply yet.`}
        text={`0 of ${silent.contacted} in the last 90 days. ${silent.contacted < MIN_SEGMENT ? "That’s too few to say it doesn’t work." : "That’s enough to try something different there."}`}
        href={`/${org}/performance?period=90d#channels`}
        action="Compare channels"
      >
        <div aria-hidden className="flex flex-wrap gap-2.5">
          {Array.from({ length: Math.min(silent.contacted, 12) }, (_, i) => (
            <i key={i} data-round className="c-mk !size-11">
              <UserRound className="size-5" strokeWidth={1.9} />
            </i>
          ))}
        </div>
      </Story>,
    );
  } else if (best) {
    cards.push(
      <Story key="channel" kind="Channels" title={`${best.label} brings the most answers.`} text={`${best.replied} of ${best.contacted} companies answered in the last 90 days.`} href={`/${org}/performance?period=90d#channels`} action="Compare channels">
        <Bars rows={channels.map((c) => ({ label: c.label, value: c.replied }))} />
      </Story>,
    );
  }

  const rivals = [...quarter.reasons.competitors].sort((a, b) => b.count - a.count);
  if (rivals[0]) {
    cards.push(
      <Story
        key="rivals"
        kind="Competitors"
        title={rivals[1]?.count === rivals[0].count ? "No competitor stands out." : `${rivals[0].label} comes up most.`}
        text={`${sentence(count(rivals[0].count))} ${rivals[0].count === 1 ? "deal has" : "deals have"} gone to them${rivals[1] ? `, and ${count(rivals[1].count)} to ${rivals[1].label}` : ""}.`}
        href={`/${org}/competitors`}
        action="See competitors"
      >
        <Bars rows={rivals.slice(0, 4).map((r) => ({ label: r.label, value: r.count }))} />
      </Story>,
    );
  }

  if (cards.length === 0) return null;
  return <div className="c-g2">{cards}</div>;
}

function Story({ kind, title, text, href, action, children }: { kind: string; title: string; text: string; href: string; action: string; children: ReactNode }) {
  return (
    <article className="c-card flex min-h-[340px] flex-col gap-2.5 !p-[30px] max-lg:min-h-0 max-lg:!p-6">
      <p className="c-sm font-semibold text-brand-text">{kind}</p>
      <h2 className="c-t2">{title}</h2>
      <p className="c-body c-sec">{text}</p>
      <div className="mt-auto pt-4">{children}</div>
      <Link href={href} className="hl-focusable inline-flex min-h-11 items-center self-start rounded-control text-ui font-semibold text-brand-text hover:underline">
        {action}
      </Link>
    </article>
  );
}

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const most = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-3">
          <span className="c-sm w-28 shrink-0 truncate">{r.label}</span>
          <span aria-hidden className="c-bar flex-1">
            <i style={{ width: `${(r.value / most) * 100}%` }} />
          </span>
          <b className="c-body hl-tabular font-semibold">{r.value}</b>
        </div>
      ))}
    </div>
  );
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const count = (n: number) => WORDS[n] ?? n.toLocaleString("en-US");
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How a reason finishes "Two deals ended …". */
const REASON: Record<string, string> = {
  timing: "because of timing",
  no_budget: "over budget",
  no_need: "for lack of need",
  chose_competitor: "with a competitor",
  missing_capability: "over something missing",
  no_response: "in silence",
  not_a_fit: "as a poor fit",
  wrong_contact: "with the wrong contact",
};
const NOTE: Record<string, string> = {
  timing: "They said not now, which is not a no.",
  no_budget: "They saw the need and had no money for it.",
  no_need: "They did not have the problem.",
  chose_competitor: "They bought, from someone else.",
  missing_capability: "They needed something you don’t offer yet.",
  no_response: "They stopped answering before a decision.",
  not_a_fit: "They were ruled out after a closer look.",
  wrong_contact: "The person who decides was never reached.",
};
