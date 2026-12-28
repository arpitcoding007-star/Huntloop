import "server-only";
import type { TenantClient } from "@huntloop/db";
import { BUSINESS_VERSION, businessStage, readBusiness, type Business, type BusinessStage } from "@huntloop/db/business";
import { canonicalizeDomain } from "@huntloop/db/identity";
import { requireOrgId } from "./org";
import { projectIdForOrg } from "./projects";
import { load, type Loaded } from "./source";

/**
 * The customer's own business as Huntloop understands it
 * (`@huntloop/db/business`): read for the screens, and changed safely.
 *
 * It sits inside `products.research`, which a new reading of the site also
 * writes, and one reading takes several requests. So every change goes
 * through `changeBusiness`: read, change, and write only if the row is still
 * the one that was read.
 */

export interface BusinessView {
  /** The site's domain, for the screen's words. */
  site: string | null;
  companyName: string;
  business: Business | null;
  stage: BusinessStage;
  /** Which reading of the site this is: a new one lists the products again. */
  reading: string | null;
  /** There is a real reading of a website to go on from. */
  canRead: boolean;
}

export interface BusinessRow {
  id: string;
  companyName: string;
  website: string;
  description: string | null;
  valueProps: string[];
  research: Record<string, unknown>;
  researchedAt: string | null;
  updatedAt: string;
  business: Business | null;
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The project's first product, when it holds a real reading of a website. */
export async function businessRow(db: TenantClient, orgId: string, projectId: string | null): Promise<BusinessRow | null> {
  let query = db
    .from("products")
    .select("id, name, website, description, value_props, research, researched_at, research_is_live, updated_at")
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(1);
  if (projectId) query = query.eq("project_id", projectId);
  const { data, error } = await query;
  if (error) throw new Error(`businessRow: ${error.message}`);
  const row = (data ?? [])[0] as unknown as Record<string, unknown> | undefined;
  const research = row?.research;
  /* A worked example is not their business, and words they typed are not a site. */
  if (!row || !row.research_is_live || !text(row.website) || !research || typeof research !== "object") return null;
  const stored = research as Record<string, unknown>;
  if (stored.origin === "described") return null;
  return {
    id: String(row.id),
    companyName: text(stored.companyName) || text(row.name),
    website: text(row.website),
    description: text(row.description) || null,
    valueProps: Array.isArray(row.value_props) ? row.value_props.filter((v): v is string => typeof v === "string") : [],
    research: stored,
    researchedAt: text(row.researched_at) || null,
    updatedAt: String(row.updated_at),
    business: readBusiness(stored),
  };
}

export async function getBusiness(orgSlug: string): Promise<Loaded<BusinessView>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getBusiness");
      const row = await businessRow(db, orgId, await projectIdForOrg(db, orgId));
      return {
        site: row ? canonicalizeDomain(row.website) : null,
        companyName: row?.companyName ?? "",
        reading: row?.researchedAt ?? null,
        business: row?.business ?? null,
        stage: businessStage(row?.business ?? null),
        canRead: Boolean(row),
      };
    },
    () => DEMO,
  );
}

const TRIES = 4;

export type BusinessChange = { ok: true; row: BusinessRow; business: Business } | { ok: false; reason: "gone" | "stopped" | "busy" | "error"; error?: string };

/**
 * One change to the stored business. `change` gets the row as it is now and
 * returns the new business, or null to leave it alone. Never overwrites a
 * change made in between: it starts again from the newer row.
 */
export async function changeBusiness(
  db: TenantClient,
  orgId: string,
  projectId: string | null,
  change: (row: BusinessRow) => { business: Business; columns?: Record<string, unknown> } | null,
): Promise<BusinessChange> {
  for (let i = 0; i < TRIES; i++) {
    const row = await businessRow(db, orgId, projectId);
    if (!row) return { ok: false, reason: "gone" };
    const next = change(row);
    if (!next) return { ok: false, reason: "stopped" };
    const { data, error } = await db
      .from("products")
      .update({ ...next.columns, research: { ...row.research, business: next.business } })
      .eq("id", row.id)
      .eq("org_id", orgId)
      .eq("updated_at", row.updatedAt)
      .select("id");
    if (error) return { ok: false, reason: "error", error: error.message };
    if (data?.length) return { ok: true, row, business: next.business };
  }
  return { ok: false, reason: "busy" };
}

/** Matches the demo workspace's own product, so the screens tell one story. */
const DEMO: BusinessView = {
  site: "huntloop.example",
  companyName: "Huntloop",
  canRead: false,
  reading: null,
  stage: "ready",
  business: {
    version: BUSINESS_VERSION,
    overview: {
      field: "Signal-based sales intelligence for B2B teams",
      summary:
        "Huntloop helps small sales teams find companies that need what they sell. It is built on buying signals: public events, such as a new job ad or a product launch, that show a company has a problem right now. For each one it explains why the company is worth contacting, and shows the page it learned that from.",
      howItWorks:
        "A team describes what it sells and who buys it, which becomes its ideal customer profile. Huntloop then watches news, job ads and websites, and scores each company it finds against that profile. A company reaches the list only with evidence, so a salesperson can check the reason before writing.",
      audiences: [
        { who: "Founders who sell themselves", need: "They have a few hours a week for sales. Opportunity search gives them a short list with a reason to talk, so none of it goes on research." },
        { who: "Sales leads with a small team", need: "They want first emails that get answers. Outreach drafts start from the event that was found, so each message has a reason to exist." },
      ],
      different: [
        { name: "Evidence before contact", meaning: "Contact databases sell long lists and leave the reason to the salesperson. Huntloop starts from the reason, so the list is shorter and every entry can be checked." },
        { name: "Timing is part of the score", meaning: "A profile match alone says who could buy. Huntloop also weighs how recent the signal is, which tells the team who may buy now." },
      ],
      sells: "Software that finds companies with a problem you solve, shows the proof, and says why now is the time to contact them.",
      customers: "Founders and sales leads at companies of 10 to 200 people that sell to other companies.",
      problem: "Sales teams spend hours searching for companies to contact, and most of the people they write to have no reason to answer.",
      revenue: "Huntloop is free today.",
      together: "Opportunity search finds the company and the reason. Outreach drafts turn that reason into a first email, so nothing is researched twice.",
    },
    products: [
      {
        id: "opportunitysearch",
        name: "Opportunity search",
        kind: "product",
        category: "Finding customers",
        oneLine: "Finds companies that match what you sell and says why each one is worth contacting now.",
        pages: ["https://huntloop.example/search"],
        tries: 0,
        edited: false,
        outdated: false,
        details: {
          about:
            "You describe who you sell to once. Huntloop then looks through public sources for companies that match, and gives each one a score. Every score comes with the reasons and the pages behind it.",
          howItWorks: "Each source is read on a schedule. When something new appears, it is matched against your customer profile and scored on fit, timing and evidence, so a strong match with no recent event stays below one that just started hiring.",
          different: "Most lead lists are filtered by size and industry. This one also asks what has changed at the company, so you reach fewer companies with a better reason.",
          fits: "It comes first. Everything it finds can go straight into Outreach drafts.",
          problem: "Lists of companies do not say who needs you or when.",
          customers: "Founders and salespeople who look for their own customers.",
          features: [
            { name: "Why now", meaning: "Shows the recent event that makes a company worth contacting today." },
            { name: "Sources", meaning: "Links every claim to the page it came from, so you can check it." },
          ],
          useCases: ["Start the week with a short list of companies that have a fresh reason to talk."],
          price: { text: "Free today.", quote: "Free" },
          availability: "Live now.",
          goodToKnow: ["You approve every message before it is sent."],
        },
      },
      {
        id: "outreachdrafts",
        name: "Outreach drafts",
        kind: "product",
        category: "Contacting them",
        oneLine: "Writes a short first email from what was found about the company.",
        pages: ["https://huntloop.example/outreach"],
        tries: 0,
        edited: false,
        outdated: false,
        details: {
          about: "For a company you choose, Huntloop drafts an email about the reason it found. You read it, change it and send it yourself.",
          howItWorks: "The draft is built from the evidence saved with the company and the product that fits it best. Nothing outside that evidence may be claimed.",
          different: null,
          fits: "It takes over where Opportunity search stops.",
          problem: "Writing a personal email to every company takes longer than most teams have.",
          customers: "Anyone who writes first emails to new customers.",
          features: [{ name: "Your style", meaning: "Learns from the changes you make to its drafts." }],
          useCases: ["Write to ten companies in the time one email used to take."],
          price: null,
          availability: "Live now.",
          goodToKnow: [],
        },
      },
    ],
    removed: [],
    readAt: "2026-07-20T09:00:00Z",
    leaseUntil: null,
    tries: 1,
    error: null,
  },
};
