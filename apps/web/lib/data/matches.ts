import { must } from "@huntloop/db";
import "server-only";
import { readMeetingReview } from "@huntloop/db/meeting-review";
import { NOW as FIXTURE_NOW, OPPORTUNITIES } from "../fixtures/opportunities";
import { established, industryKey, rankMatches, type Match, type MatchCandidate, type MeetingTally } from "../matches/rank";
import { getProjectBrief, type ProjectBrief } from "./brief";
import { triggerLabel } from "./opportunity-map";
import { requireOrgId } from "./org";
import { projectMatchFor } from "./projects";
import { load, type Loaded } from "./source";

/**
 * The Matches page's read: opportunities nobody has contacted yet, ordered for
 * this project (`lib/matches/rank.ts`). A view over what Discover, scoring,
 * the brief and the meeting answers already wrote. It finds nothing itself.
 */

export interface Matches {
  matches: Match[];
  /** Uncontacted opportunities in the project, matched or not. */
  considered: number;
  brief: ProjectBrief;
}

/** Nobody has written to these yet. */
const OPEN = ["discovered", "researching", "qualified", "assigned"];
const READ_LIMIT = 200;

/* eslint-disable @typescript-eslint/no-explicit-any -- embedded-select rows; see the note in icp.ts. */
const one = (v: any) => (Array.isArray(v) ? v[0] : v) ?? null;

function candidateOf(row: any): MatchCandidate {
  const company = one(row.companies) ?? {};
  const trigger = one(company.company_triggers);
  const person = one(row.primary);
  const name = [person?.first_name, person?.last_name].filter(Boolean).join(" ");
  return {
    id: String(row.id),
    company: String(company.name ?? "A company"),
    domain: String(company.canonical_domain ?? ""),
    industry: company.industry ?? null,
    place: [company.region, company.country].filter(Boolean).join(", ") || null,
    priority: row.priority,
    score: typeof one(row.opportunity_scores)?.score === "number" ? one(row.opportunity_scores).score : null,
    trigger: trigger ? { label: triggerLabel(String(trigger.trigger_type)), date: trigger.event_date ?? null } : null,
    person: name ? { name, title: person.title ?? null } : null,
    whyNow: row.why_now ?? null,
    problem: row.identified_problem ?? null,
    theyGet: established(row.potential_use_case),
    priorityReason: String(row.priority_reason ?? ""),
  };
}

export async function getMatches(orgSlug: string): Promise<Loaded<Matches>> {
  const { data: brief } = await getProjectBrief(orgSlug);
  const plans = [brief.values.coming_up, brief.values.objective].filter((v): v is string => Boolean(v));
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getMatches");
      const inProject = await projectMatchFor(db, orgId);
      const [opportunities, reviews] = await Promise.all([
        db
          .from("opportunities")
          .select(
            `id, priority, priority_reason, why_now, identified_problem, potential_use_case,
             companies!inner(name, canonical_domain, industry, region, country, company_triggers(trigger_type, event_date, deleted_at)),
             opportunity_scores(score, computed_at),
             primary:people!primary_person_id(first_name, last_name, title)`,
            { count: "exact" },
          )
          .eq("org_id", orgId)
          .match(inProject)
          .in("status", OPEN)
          .in("priority", ["hot", "warm", "watch"])
          .is("deleted_at", null)
          .is("companies.deleted_at", null)
          .order("computed_at", { referencedTable: "opportunity_scores", ascending: false })
          .limit(1, { referencedTable: "opportunity_scores" })
          .is("companies.company_triggers.deleted_at", null)
          .order("event_date", { referencedTable: "companies.company_triggers", ascending: false })
          .limit(1, { referencedTable: "companies.company_triggers" })
          .order("priority", { ascending: true })
          .order("first_seen_at", { ascending: false })
          .limit(READ_LIMIT),
        must(
          db
            .from("activities")
            .select("opportunity_id, payload, occurred_at, companies(industry)")
            .eq("org_id", orgId)
            .eq("kind", "note")
            .not("payload->meeting_review", "is", null)
            .is("deleted_at", null)
            .order("occurred_at", { ascending: false })
            .limit(500),
          "the activity",
        ),
      ]);
      if (opportunities.error) throw new Error(`getMatches: ${opportunities.error.message}`);

      /* Meeting answers add detail; without them the order rests on the rest. */
      const meetings = new Map<string, MeetingTally>();
      const answers: any[] = reviews.data ?? [];
      for (const r of answers) {
        const review = readMeetingReview(r.payload);
        const key = industryKey(one(r.companies)?.industry);
        if (!key || !review?.worth || review.worth === "partly") continue;
        const tally = meetings.get(key) ?? { worth: 0, not: 0 };
        if (review.worth === "yes") tally.worth += 1;
        else tally.not += 1;
        meetings.set(key, tally);
      }

      const rows: any[] = opportunities.data ?? [];
      return {
        matches: rankMatches(rows.map(candidateOf), { plans, meetings, now: new Date() }),
        considered: opportunities.count ?? rows.length,
        brief,
      };
    },
    () => {
      const open = OPPORTUNITIES.filter((o) => OPEN.includes(o.status.toLowerCase()) && o.priority !== "ignore");
      return {
        matches: rankMatches(
          open.map((o): MatchCandidate => {
            const person = o.buyers.find((b) => b.isDecisionMaker) ?? o.buyers[0];
            return {
              id: o.id,
              company: o.company,
              domain: o.domain,
              industry: o.industry,
              place: o.location,
              priority: o.priority,
              score: o.score,
              trigger: { label: o.trigger, date: o.triggerDate },
              person: person ? { name: person.name, title: person.title } : null,
              whyNow: o.whyNow,
              problem: o.identifiedProblem,
              theyGet: established(o.potentialUseCase),
              priorityReason: o.priorityReason,
            };
          }),
          { plans, meetings: new Map(), now: FIXTURE_NOW },
        ),
        considered: open.length,
        brief,
      };
    },
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
