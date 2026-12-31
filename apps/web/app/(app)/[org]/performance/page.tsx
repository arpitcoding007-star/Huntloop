import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardBody, CardHeader, Note, PageHeader, SegmentedNav, type Metric } from "@huntloop/ui";
import { Mail, MessageSquare, Phone, Users, type LucideIcon } from "lucide-react";
import { canAdmin, canSpend, currentViewer } from "../../../../lib/data/membership";
import { getActivation } from "../../../../lib/data/activation";
import { getShellChrome } from "../../../../lib/data/chrome";
import { getOnboardingState } from "../../../../lib/data/onboarding";
import { getPerformance, type PerformanceScope } from "../../../../lib/data/performance";
import { personalize } from "../../../../lib/data/personalization";
import { routeMetadata } from "../../../../lib/navigation/registry";
import { MIN_SEGMENT, PERIODS, PERIOD_LABEL, windowsFor, type Funnel, type Insight, type Period, type TrendKey } from "../../../../lib/performance/compute";
import { sentenceCase } from "../../../../lib/sentence-case";
import { Explorer } from "../_charts/Explorer";
import { DemoFigures } from "../DemoFigures";
import { ActivationCard } from "./ActivationCard";
import { AnswerTimes } from "./AnswerTimes";
import { AnswerWeeks } from "./AnswerWeeks";
import { Breakdowns } from "./Breakdowns";
import { DimensionOutcomes } from "./DimensionOutcomes";
import { GoalsCard } from "./GoalsCard";
import { Narrative } from "./Narrative";
import { ShareReport } from "./ShareReport";

/**
 * Performance: what the loop is producing, and why (COMMAND.md §16.3-E; drawn
 * in design/calm/mock/2).
 *
 * The figures and their days first, then six short answers: from found to
 * won, how many wrote back, which channel, when, what is open, what it cost.
 * The tests, splits and tables those rest on follow under "In more detail".
 *
 * Rates are measured on the companies first contacted in the period, on every
 * channel, and are only given from MIN_SEGMENT companies.
 */

const pct = (r: number | null) => (r === null ? "–" : `${Math.round(r * 100)}%`);
const days = (d: number | null) => (d === null ? "Not known yet" : d < 1 ? "Under a day" : `${Math.round(d * 10) / 10} days`);
/** Whole US dollars: the unit the Deal value field takes. */
const money = (cents: number) => `$${Math.round(cents / 100).toLocaleString("en-US")}`;
const spent = (cents: number | null) => (cents === null ? "Not known yet" : `$${(cents / 100).toFixed(2)}`);

/** The figures the page leads with, in the order the work happens. */
const TREND: { key: TrendKey; label: string; noun: Metric["noun"] }[] = [
  { key: "discovered", label: "Found", noun: ["company found", "companies found"] },
  { key: "contacted", label: "Contacted", noun: ["company contacted", "companies contacted"] },
  { key: "replied", label: "Replied", noun: ["company replied", "companies replied"] },
  { key: "meetings", label: "Meetings", noun: ["meeting booked", "meetings booked"] },
  { key: "won", label: "Won", noun: ["deal won", "deals won"] },
];
/** The three that are one press away; the months wait in the menu. */
const SHORT: { period: Period; label: string }[] = [
  { period: "7d", label: "7 days" },
  { period: "30d", label: "30 days" },
  { period: "90d", label: "90 days" },
];
const PERIOD_NOUN: Record<Period, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days", month: "days", "last-month": "month" };
const CHANNEL: Record<string, { icon: LucideIcon; tile: string }> = {
  email: { icon: Mail, tile: "var(--hl-tile-1)" },
  linkedin: { icon: MessageSquare, tile: "var(--hl-tile-2)" },
  phone: { icon: Phone, tile: "var(--hl-tile-7)" },
};
const DOT: Record<Insight["tone"], string> = { strength: "bg-dot-good", risk: "bg-dot-warm", change: "bg-brand-vivid", info: "bg-fg-muted" };

export default async function PerformancePage({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ period?: string; scope?: string }> }) {
  const { org } = await params;
  const { period: requested, scope: requestedScope } = await searchParams;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const period: Period = (PERIODS as readonly string[]).includes(requested ?? "") ? (requested as Period) : "30d";
  /* "Me" by default for roles that work their own accounts (SDR, AE), the same
     rule Needs you uses for Mine, and the whole workspace otherwise. An
     explicit `?scope=` always wins. */
  const onboarding = await getOnboardingState(org);
  const roleDefault: PerformanceScope = personalize(onboarding?.role ?? null, onboarding?.goals ?? [], org).defaultFilter === "assigned" ? "mine" : "everyone";
  const scope: PerformanceScope = requestedScope === "mine" || requestedScope === "everyone" ? requestedScope : roleDefault;
  const [{ data, source }, { data: activation }, chrome] = await Promise.all([getPerformance(org, period, scope), getActivation(org), getShellChrome(org)]);
  const p = data.performance;
  const f: Funnel = p.funnel;
  const prev: Funnel = p.previousFunnel;
  const pv = p.pipeline;
  const here = (over: { period?: Period; scope?: PerformanceScope }) => `/${org}/performance?period=${over.period ?? period}&scope=${over.scope ?? scope}`;
  const exportHref = (table: string) => `/${org}/performance/export?period=${period}&table=${table}${scope === "mine" ? "&scope=mine" : ""}`;
  const noun = PERIOD_NOUN[period];
  const words = PERIOD_LABEL[period].toLowerCase().replace(/^last (\d)/, "the last $1");

  /* A change needs a period to compare with: not one from before the
     workspace existed. */
  const now = new Date();
  const born = activation?.steps.find((s) => s.key === "signup")?.at ?? null;
  const comparable = born === null || Date.parse(born) <= windowsFor(period, now).previous.from.getTime() || TREND.some((t) => prev[t.key] > 0);
  const age = born ? Math.max(1, Math.floor((now.getTime() - Date.parse(born)) / 86_400_000)) : 0;

  const channels = p.breakdowns.channel.filter((c) => c.contacted > 0);
  const best = [...channels].sort((a, b) => b.replied - a.replied)[0];
  const replies = channels.reduce((n, c) => n + c.replied, 0);
  const few = p.cohort.contacted < MIN_SEGMENT || p.cohort.replyRate === null;
  const stages = [
    ["Found", f.discovered],
    ["Hot or warm", f.qualified],
    ["Contacted", f.contacted],
    ["Replied", f.replied],
    ["Positive", f.positive],
    ["Meetings", f.meetings],
    ["Won", f.won],
  ] as const;
  const turned = activation?.steps.every((step) => step.at !== null) ?? false;

  return (
    <div className="c-page">
      <PageHeader
        title="Performance"
        description={[scope === "mine" && "The companies you own", !SHORT.some((x) => x.period === period) && PERIOD_LABEL[period]].filter(Boolean).join(", ") || undefined}
        className="mb-6"
        views={[
          ...(["everyone", "mine"] as const).map((value) => ({ label: value === "mine" ? "Only mine" : "Everyone’s", href: here({ scope: value }), current: value === scope })),
          ...(["month", "last-month"] as const).map((value, i) => ({ label: PERIOD_LABEL[value], href: here({ period: value }), current: value === period, separated: i === 0 })),
        ]}
      />
      <div className="mb-[18px] flex flex-wrap items-center gap-3">
        <SegmentedNav label="Period" linkComponent={Link} items={SHORT.map((s) => ({ href: here({ period: s.period }), label: s.label, current: s.period === period }))} />
        <span className="ml-auto" />
        <ShareReport
          org={chrome.orgName}
          period={PERIOD_LABEL[period]}
          reportHref={`/${org}/performance/report?period=${period}&scope=${scope}`}
          figure={String(f.discovered)}
          label={f.discovered === 1 ? "company found." : "companies found."}
          text={`${f.contacted} contacted, ${f.replied} replied, ${f.meetings} ${f.meetings === 1 ? "meeting" : "meetings"}.`}
          exports={[
            { label: "Export the numbers", href: exportHref("funnel") },
            { label: "Export where replies come from", href: exportHref("segments") },
            { label: "Export why deals ended", href: exportHref("reasons") },
            { label: "Export stalled deals", href: exportHref("stalled") },
          ]}
        />
      </div>

      {(source !== "live" || data.partial) && (
        <div className="mb-[18px] space-y-3">
          {source !== "live" && <DemoFigures what="These figures come from example opportunities with no outreach history, which is why most of the screen says there is nothing to measure yet." />}
          {data.partial && <Note tone="warning">{data.partial}</Note>}
        </div>
      )}

      {/* Until the loop has turned once, the next step is the page's answer.
          After that it is history, and moves to the foot. */}
      {activation && !turned && (
        <section aria-label="Is the loop working?" className="mb-[18px]">
          <ActivationCard summary={activation} />
        </section>
      )}

      <section aria-label="The period at a glance" className="c-card">
        <Explorer
          points={p.trend.points}
          grain={p.trend.weekly ? "week by week" : "day by day"}
          period={noun}
          noEarlier={`${chrome.orgName} is ${age} ${age === 1 ? "day" : "days"} old, so there are no earlier ${noun} to compare.`}
          metrics={TREND.map(({ key, label, noun: said }) => ({
            key,
            label,
            noun: said,
            total: f[key],
            previousTotal: comparable ? prev[key] : null,
            values: p.trend.measures[key].now,
            previous: p.trend.measures[key].before,
            behind: p.trend.measures[key].who.map((day) => day.map((c) => ({ label: c.name, href: `/${org}/opportunities/${c.id}` }))),
          }))}
        />
      </section>

      <div className="c-g2 mt-[18px]">
        <section aria-labelledby="funnel" className="c-card">
          <h2 id="funnel" className="c-t3">
            From found to won
          </h2>
          <p className="c-body c-sec mt-1 mb-2.5">What happened in {words}</p>
          <ol data-testid="funnel">
            {stages.map(([label, value]) => (
              <Bar key={label} label={label} value={String(value)} share={value / Math.max(1, ...stages.map((s) => s[1]))} />
            ))}
          </ol>
        </section>

        <section aria-labelledby="rate" className="c-card flex flex-col gap-[18px]">
          <div>
            <h2 id="rate" className="c-t3">
              {few ? "Too few to judge a rate." : `${pct(p.cohort.replyRate)} wrote back.`}
            </h2>
            <p className="c-body c-sec mt-1">
              {p.cohort.replied} {p.cohort.replied === 1 ? "reply" : "replies"} from {p.cohort.contacted} {p.cohort.contacted === 1 ? "company" : "companies"} contacted
              {!few && p.previousCohort.contacted >= MIN_SEGMENT && comparable && `, ${pct(p.previousCohort.replyRate)} before`}
            </p>
          </div>
          <div className="grid flex-1 place-items-center">
            <span aria-hidden className="c-ring" style={{ width: 196, height: 196 }}>
              <svg viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="15.915" strokeWidth="3.4" />
                <circle cx="18" cy="18" r="15.915" strokeWidth="3.4" strokeDasharray={`${few ? 0 : Math.round((p.cohort.replyRate ?? 0) * 100)} 100`} strokeOpacity={few || !p.cohort.replyRate ? 0 : 1} transform="rotate(-90 18 18)" />
              </svg>
              <b style={{ fontSize: 40 }}>{few ? `${p.cohort.replied} of ${p.cohort.contacted}` : pct(p.cohort.replyRate)}</b>
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-[18px]">
            <Fact label="Typical wait for a reply" value={days(p.cohort.medianDaysToReply)} />
            <Fact label="Typical wait for a meeting" value={days(p.cohort.medianDaysToMeeting)} />
          </dl>
        </section>

        <section aria-labelledby="channels" className="c-card">
          <h2 id="channels" className="c-t3">
            {!best || replies === 0 ? "No channel has brought a reply yet." : best.replied * 2 > replies ? `${best.label} brings the answers.` : "More than one channel gets answers."}
          </h2>
          <p className="c-body c-sec mt-1 mb-2.5">Companies that replied, by first channel. Under {MIN_SEGMENT} is too few to judge.</p>
          {channels.length === 0 && <p className="c-body">Nobody was first contacted in {words}.</p>}
          {channels.map((c) => {
            const { icon: Icon, tile } = CHANNEL[c.key] ?? { icon: Users, tile: "var(--hl-tile-7)" };
            const enough = c.contacted >= MIN_SEGMENT;
            return (
              <div key={c.key} className="flex min-h-[92px] items-center gap-3.5">
                <span aria-hidden className="c-gi" style={{ background: tile }}>
                  <Icon className="size-[18px]" strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="c-body flex">
                    <span className="font-semibold">{c.label}</span>
                    <span className="hl-tabular ml-auto">{enough ? pct(c.replyRate) : `${c.replied} of ${c.contacted}`}</span>
                  </p>
                  <span aria-hidden className="c-bar mt-2 mb-1.5">
                    <i style={{ width: enough ? pct(c.replyRate) : 0 }} />
                  </span>
                  <p className="c-sm c-sec">{enough ? `${c.replied} of ${c.contacted} companies` : "Too few to judge"}</p>
                </div>
              </div>
            );
          })}
        </section>

        <section className="c-card">
          <AnswerTimes at={p.answeredAt} period={words} />
        </section>

        {/* Only values people typed in (0040): a total over 5 of 181 deals is
            a floor, and says so. */}
        <section aria-labelledby="value" className="c-card">
          <h2 id="value" className="c-t3">
            {pv.openWithValue === 0 ? "No open deal has a value yet." : `${money(pv.openCents)} is open.`}
          </h2>
          <p className="c-body c-sec mt-1 mb-3.5">
            {pv.openWithValue === 0
              ? "Add one on an opportunity and it is counted here."
              : `${pv.openWithValue} of ${pv.openCount} open ${pv.openCount === 1 ? "deal has" : "deals have"} a value. The rest are counted, not guessed.`}
          </p>
          <dl>
            {pv.openByStage.map((s) => (
              <Line key={s.stage} label={sentenceCase(s.stage)} value={money(s.cents)} />
            ))}
            <Line label={`Won in ${words}`} value={pv.wonWithValue === 0 ? (pv.wonCount === 0 ? "None" : `${pv.wonCount}, no value given`) : money(pv.wonCents)} />
          </dl>
        </section>

        <section aria-labelledby="cost" className="c-card">
          <h2 id="cost" className="c-t3">
            What it cost
          </h2>
          <p className="c-body c-sec mt-1 mb-3.5">
            <Link href={`/${org}/analytics`} className="hl-focusable rounded-sm text-brand-text hover:underline">
              AI spend
            </Link>{" "}
            in {words}
            {scope === "mine" && ", for the whole workspace"}
          </p>
          <dl>
            <Line label="Spent on AI" value={spent(p.cost.aiCents)} />
            <Line label="For each hot or warm company" value={spent(p.cost.perQualifiedCents)} />
            <Line label="For each meeting" value={spent(p.cost.perMeetingCents)} />
            {p.cost.providerCredits > 0 && <Line label="Data credits used" value={p.cost.providerCredits.toLocaleString("en-US")} />}
          </dl>
        </section>
      </div>

      {/* ── What the six answers rest on ─────────────────────────────── */}
      <h2 className="c-t2 mt-[52px] mb-[18px]">In more detail</h2>

      <section aria-labelledby="insights">
        <h3 id="insights" className="c-gl">
          What the data says
        </h3>
        <div className="c-list">
          {p.insights.map((i) => (
            <div key={i.id} className="c-li">
              <span aria-hidden className={`c-dot ${DOT[i.tone]}`} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{i.headline}</p>
                <p className="c-sm c-sec">{i.basis}</p>
              </div>
              {i.breakdown && (
                <a href="#breakdowns" className="hl-focusable hl-hit shrink-0 rounded-sm text-ui font-semibold text-brand-text hover:underline">
                  See them
                </a>
              )}
            </div>
          ))}
          {p.insights.length === 0 && (
            <p className="c-li">
              <span className="c-sec">Nothing stands out. No group differs from the rest by more than chance, and nothing is stalled.</span>
            </p>
          )}
        </div>
        <Narrative org={org} period={period} scope={scope} canAsk={canSpend(viewer)} />
      </section>

      <section className="mt-[18px]">
        <Breakdowns org={org} breakdowns={p.breakdowns} />
      </section>

      <div className="c-g2 mt-[18px]">
        <Card flush>
          <CardHeader title="How fast companies answer" description="By the week they were first contacted: how many had answered within each stretch." />
          <CardBody>
            <AnswerWeeks weeks={p.answers} />
          </CardBody>
        </Card>
        <Card flush>
          <CardHeader title="Why deals ended" description={`Lost and not-a-fit reasons recorded in ${words}.`} />
          <CardBody>
            {p.reasons.lost.length + p.reasons.disqualified.length === 0 ? (
              <p className="c-body c-sec">No deal was lost or ruled out, or none was given a reason. Reasons are asked for when a deal moves to Lost and when it is marked not a fit.</p>
            ) : (
              (
                [
                  ["Lost", p.reasons.lost],
                  ["Not a fit", p.reasons.disqualified],
                  ["Lost to", p.reasons.competitors],
                ] as const
              ).map(
                ([title, list]) =>
                  list.length > 0 && (
                    <div key={title} className="mt-3 first:mt-0">
                      <h4 className="c-sm c-sec font-semibold">{title}</h4>
                      <ul>
                        {list.map((t) => (
                          <Bar key={t.key} label={t.label} value={String(t.count)} share={t.count / Math.max(...list.map((x) => x.count))} />
                        ))}
                      </ul>
                    </div>
                  ),
              )
            )}
          </CardBody>
        </Card>
      </div>

      {/* Which score dimensions line up with results (ML-22b). */}
      {p.dimensions.some((d) => d.bands.some((b) => b.key !== "unknown")) && (
        <section className="mt-[18px]">
          <DimensionOutcomes dimensions={p.dimensions} />
        </section>
      )}

      <div className="c-g2 mt-[18px]">
        <GoalsCard org={org} goals={data.goals} progress={data.progress} canAdmin={canAdmin(viewer)} />
        <Card flush>
          <CardHeader title="Stalled deals" description="At meeting or proposal, with nothing for 14 days or more." />
          <CardBody>
            {p.stalled.length === 0 ? (
              <p className="c-body c-sec">Nothing late in the pipeline has gone quiet.</p>
            ) : (
              <ul>
                {p.stalled.slice(0, 10).map((s) => (
                  <li key={s.id} className="flex min-h-11 items-center justify-between gap-3">
                    <Link href={`/${org}/opportunities/${s.id}`} className="hl-focusable hl-hit c-body truncate rounded-sm font-semibold hover:underline">
                      {s.company}
                    </Link>
                    <span className="c-sm c-sec shrink-0">
                      {sentenceCase(s.stage)}, {s.idleDays} days
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {activation && turned && (
        <section aria-label="Is the loop working?" className="mt-[18px]">
          <ActivationCard summary={activation} />
        </section>
      )}
    </div>
  );
}

function Bar({ label, value, share }: { label: string; value: string; share: number }) {
  return (
    <li className="flex flex-col gap-[7px] py-2">
      <span className="c-body flex">
        <span>{label}</span>
        <span className="hl-tabular ml-auto font-semibold">{value}</span>
      </span>
      <span aria-hidden className="c-bar">
        <i style={{ width: `${share * 100}%` }} />
      </span>
    </li>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="c-sm c-sec">{label}</dt>
      <dd className="c-mid">{value}</dd>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="c-body flex min-h-11 items-center gap-3">
      <dt>{label}</dt>
      <dd className="hl-tabular ml-auto text-right font-semibold">{value}</dd>
    </div>
  );
}

export const metadata = routeMetadata("performance");
