import "server-only";
import { must, type TenantClient } from "@huntloop/db";
import {
  BRIEF_NOTE_KEYS,
  BRIEF_TOPICS,
  briefNoteKey,
  briefNoteValue,
  suggestionsFromSite,
  type BriefFinding,
  type BriefKey,
  type BriefValues,
  type SiteSuggestion,
} from "@huntloop/db/brief";
import { readBusiness } from "@huntloop/db/business";
import { readKeyedNotes } from "./memory";
import { requireOrgId } from "./org";
import { projectIdForOrg } from "./projects";
import { load, type Loaded } from "./source";

/**
 * One project's brief (`@huntloop/db/brief`), read from where each topic
 * already lives: the project's product, and the project's notes. The website
 * reading kept on the product (`0026`) supplies suggestions for the gaps.
 */

export interface BriefWebsite {
  url: string;
  readAt: string | null;
  findings: (BriefFinding & { label: string })[];
}

export interface ProjectBrief {
  projectId: string | null;
  projectName: string;
  productId: string | null;
  /** More than one product: the brief fills the first, the rest have their own form. */
  productCount: number;
  values: BriefValues;
  /** From the website, only for topics with nothing saved. */
  suggestions: Partial<Record<BriefKey, SiteSuggestion>>;
  website: BriefWebsite | null;
}

/** The project's first product: the one the brief describes. */
export async function briefProduct(db: TenantClient, orgId: string, projectId: string | null) {
  let query = db
    .from("products")
    .select("id, name, website, description, audience, positioning, value_props, proof_points, research, researched_at, research_is_live", {
      count: "exact",
    })
    .eq("org_id", orgId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true })
    .limit(1);
  if (projectId) query = query.eq("project_id", projectId);
  const { data, error, count } = await query;
  if (error) throw new Error(`briefProduct: ${error.message}`);
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return { row: rows[0] ?? null, count: count ?? rows.length };
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const lines = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").join("\n") : "");

/** Stored research, read defensively: an older shape gives fewer findings, never a throw. */
export function findingsOf(research: unknown): BriefWebsite["findings"] {
  const r = (research ?? {}) as { findings?: unknown; offer?: unknown };
  return [r.findings, r.offer].flatMap((list) =>
    (Array.isArray(list) ? list : []).flatMap((item) => {
      const f = (item ?? {}) as Record<string, unknown>;
      const kind = f.kind === "fact" || f.kind === "inference" || f.kind === "unknown" ? f.kind : null;
      if (!kind || !text(f.value) || !text(f.field)) return [];
      return [{ field: text(f.field), label: text(f.label) || text(f.field), kind, value: text(f.value), sourceUrl: text(f.sourceUrl) || null }];
    }),
  );
}

export async function getProjectBrief(orgSlug: string): Promise<Loaded<ProjectBrief>> {
  return load(
    async (db) => {
      const orgId = await requireOrgId(orgSlug, "getProjectBrief");
      const projectId = await projectIdForOrg(db, orgId);
      const [{ row, count }, notes, project] = await Promise.all([
        briefProduct(db, orgId, projectId),
        readKeyedNotes(db, orgId, projectId, BRIEF_NOTE_KEYS),
        projectId ? must(db.from("projects").select("name").eq("id", projectId).maybeSingle(), "your projects") : Promise.resolve({ data: null }),
      ]);

      const values: BriefValues = {};
      for (const t of BRIEF_TOPICS) {
        const raw = t.store.kind === "product" ? row?.[t.store.column] : null;
        const note = t.store.kind === "note" ? notes.get(briefNoteKey(t.key)) : undefined;
        const value = t.store.kind === "note" ? (note ? briefNoteValue(t, note.content) : "") : t.list ? lines(raw) : text(raw);
        if (value) values[t.key] = value;
      }

      /* A worked example (no model configured) is never a reading of their site. */
      const findings = row?.research_is_live ? findingsOf(row.research) : [];
      const suggestions = suggestionsFromSite(findings);
      /* The plain explanation, where one was made: the same reading, better said. */
      const overview = row?.research_is_live ? readBusiness(row.research)?.overview : null;
      const different = overview?.different.map((d) => `${d.name}: ${d.meaning}`).join("\n");
      const said: Partial<Record<BriefKey, string | null>> = { sells: overview?.sells, audience: overview?.customers, value: overview?.problem, positioning: different, business_model: overview?.revenue };
      for (const [key, value] of Object.entries(said) as [BriefKey, string | null | undefined][]) {
        if (value) suggestions[key] = { value, kind: "inference", sourceUrl: suggestions[key]?.sourceUrl ?? null };
      }
      for (const key of Object.keys(suggestions) as BriefKey[]) if (values[key]) delete suggestions[key];

      return {
        projectId,
        projectName: text((project.data as { name?: string } | null)?.name) || "Your business",
        productId: row ? String(row.id) : null,
        productCount: count,
        values,
        suggestions,
        website: row && text(row.website) ? { url: text(row.website), readAt: findings.length ? text(row.researched_at) || null : null, findings } : null,
      };
    },
    () => DEMO,
  );
}

const DEMO: ProjectBrief = {
  projectId: null,
  projectName: "Main",
  productId: "demo-product",
  productCount: 1,
  values: {
    sells: "Finds companies with a problem you solve, proves it with evidence, and says why now.",
    audience: "Founders and sales leads at B2B companies with 10 to 200 people.",
    value: "Evidence before pitch\nWhy-now on every opportunity",
    other_side: "A short list of their own buyers who have a reason to talk this month.",
  },
  suggestions: {
    positioning: {
      value: "Compared with list tools, it starts from evidence rather than volume.",
      kind: "inference",
      sourceUrl: null,
    },
  },
  website: {
    url: "https://huntloop.example",
    readAt: "2026-07-20T09:00:00Z",
    findings: [
      { field: "sells", label: "What you sell", kind: "fact", value: "Software that finds companies worth contacting and shows the evidence.", sourceUrl: "https://huntloop.example" },
      { field: "positioning", label: "How you differ", kind: "inference", value: "Compared with list tools, it starts from evidence rather than volume.", sourceUrl: null },
      { field: "business_model", label: "Business model", kind: "unknown", value: "No pricing is published on the site.", sourceUrl: null },
    ],
  },
};
