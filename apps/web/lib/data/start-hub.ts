import "server-only";
import type { Objective } from "../onboarding/steps";
import { isExchangeEnabled } from "../exchange/flag";
import { getActivation } from "./activation";
import { getObjectives, getOnboardingState } from "./onboarding";
import { requireOrgId } from "./org";
import type { BusinessOverview } from "@huntloop/db/business";
import { getBusiness, type BusinessView } from "./business";
import { listProducts } from "./product";
import { load } from "./source";

/**
 * Everything Home's "Getting started" block shows, from data that already
 * exists: the objectives picked at sign-up (0083, or `organizations.settings`
 * until it is applied), `org_activation` for milestones, and the product the
 * background website read produces.
 *
 * Research has no status row of its own: `saveAboutYou` starts it with
 * `after()` and it writes the product when it succeeds. So "still reading"
 * is inferred from a young workspace with a website and no product yet, and
 * after ten minutes the same state is reported as not read, never as done.
 */
export interface StartAction {
  key: string;
  label: string;
  description: string;
  href: string;
}

export interface StartMilestone {
  key: string;
  label: string;
  done: boolean;
  next: string;
  href: string;
}

export type ResearchState =
  | { kind: "none" }
  | { kind: "reading"; site: string | null }
  | { kind: "failed" }
  /** P1-7: the person chose not to have the site read at sign-up. */
  | { kind: "not_read"; site: string | null }
  | { kind: "understood"; name: string; description: string | null; points: string[]; overview: BusinessOverview | null };

const READING_WINDOW_MS = 10 * 60_000;

function actionFor(org: string, o: Objective): StartAction | null {
  const p = (path: string) => `/${org}${path}`;
  switch (o) {
    case "find_customers":
      return { key: o, label: "Find companies that fit", description: "Ranked by fit, each with why now.", href: p("/opportunities") };
    case "research":
      return { key: o, label: "Research a company", description: "Paste a website; a sourced read in about a minute.", href: p("/analyze") };
    case "work_list":
      return { key: o, label: "Import a list", description: "Upload accounts; Huntloop ranks them and watches for signals.", href: p("/imports") };
    case "find_contacts":
      return { key: o, label: "Find the right people", description: "Who to talk to, and whether you can reach them.", href: p("/contacts") };
    case "write_outreach":
      return { key: o, label: "Review drafts", description: "Messages grounded in why each company fits.", href: p("/needs-you") };
    case "whats_working":
      return { key: o, label: "See what's working", description: "Which signals and messages convert.", href: p("/performance") };
    case "buy":
      return isExchangeEnabled()
        ? { key: o, label: "Post what you need", description: "Suppliers never see your name until you accept.", href: p("/exchange/new") }
        : null;
    case "sell":
      return isExchangeEnabled()
        ? { key: o, label: "List what you sell", description: "See anonymous requests that match.", href: p("/exchange/supplier") }
        : null;
  }
}

const SHORT_NEXT: Record<string, string> = {
  warm: "Find opportunities",
  send: "Set up sending",
  reply: "Open the inbox",
  meeting: "Open pipeline",
};

export async function getStartHub(org: string): Promise<{
  actions: StartAction[];
  milestones: StartMilestone[];
  research: ResearchState;
  business: BusinessView;
}> {
  const [objectives, onboarding, { data: activation, source }, { data: products }, { data: business }, { data: orgRow }] = await Promise.all([
    getObjectives(org),
    getOnboardingState(org),
    getActivation(org),
    listProducts(org),
    getBusiness(org),
    load(
      async (db) => {
        const orgId = await requireOrgId(org, "getStartHub");
        const { data, error } = await db
          .from("organizations")
          .select("primary_domain, created_at")
          .eq("id", orgId)
          .maybeSingle();
        if (error) throw new Error(`getStartHub: ${error.message}`);
        if (!data) return null;
        /* P1-7: research is a choice at sign-up. No research run on record
           means it was never asked for, which is not a failed read. */
        const { count, error: runError } = await db
          .from("ai_runs")
          .select("id", { count: "exact", head: true })
          .eq("org_id", orgId)
          .eq("task", "research_company");
        if (runError) throw new Error(`getStartHub: ${runError.message}`);
        return { ...(data as { primary_domain: string | null; created_at: string }), researched: (count ?? 0) > 0 };
      },
      () => null,
    ),
  ]);

  const picked: Objective[] = objectives.length ? objectives : ["find_customers", "research"];
  const fallback: Objective[] = ["find_customers", "research", "work_list"];
  const actions: StartAction[] = [];
  for (const o of [...picked, ...fallback]) {
    if (actions.length >= 3 || actions.some((a) => a.key === o)) continue;
    const a = actionFor(org, o);
    if (a) actions.push(a);
  }

  const milestones: StartMilestone[] = [];
  if (source === "live" && activation) {
    if (onboarding?.workspaceKind !== "personal") {
      milestones.push({
        key: "product",
        label: "Say what you sell",
        done: Boolean(onboarding?.hasProduct),
        next: "Add it",
        href: `/${org}/settings/product`,
      });
    }
    for (const s of activation.steps.filter((x) => x.key !== "signup")) {
      milestones.push({ key: s.key, label: s.label, done: s.at !== null, next: SHORT_NEXT[s.key] ?? "Open", href: s.href });
    }
  }

  let research: ResearchState = { kind: "none" };
  if (source === "live" && orgRow && onboarding?.workspaceKind !== "personal") {
    const age = Date.now() - new Date(orgRow.created_at).getTime();
    const product = products[0];
    if (product) {
      research = {
        kind: "understood",
        name: product.name,
        description: product.description,
        points: product.valueProps.slice(0, 3),
        overview: business.business?.overview ?? null,
      };
    } else if (!product && orgRow.primary_domain && !orgRow.researched) {
      research = { kind: "not_read", site: orgRow.primary_domain };
    } else if (!product && orgRow.primary_domain) {
      research = age < READING_WINDOW_MS ? { kind: "reading", site: orgRow.primary_domain } : { kind: "failed" };
    }
  }

  return { actions, milestones, research, business };
}
