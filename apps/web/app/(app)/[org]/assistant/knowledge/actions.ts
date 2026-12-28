"use server";

import { revalidatePath } from "next/cache";
import { isAiConfigured } from "@huntloop/ai";
import {
  BRIEF_NOTE_TASKS,
  BRIEF_TOPICS,
  briefNoteKey,
  briefNoteText,
  briefTopic,
  cleanBriefValue,
  fileBriefAnswer,
  mergeBriefTurn,
  nextBriefTopic,
  plainBriefQuestion,
  shortBriefAnswer,
  type BriefKey,
  type BriefState,
  type BriefValues,
} from "@huntloop/db/brief";
import { buyersLine, productLine, readBusiness, restartBusiness } from "@huntloop/db/business";
import { canonicalizeDomain } from "@huntloop/db/identity";
import { draft } from "../../../../../lib/ai/icp-draft";
import { askBrief } from "../../../../../lib/ai/intake";
import { research } from "../../../../../lib/ai/research";
import { briefProduct, findingsOf, getProjectBrief } from "../../../../../lib/data/brief";
import { getBusiness } from "../../../../../lib/data/business";
import { listIcps } from "../../../../../lib/data/icp";
import { canSpend, canWrite, currentViewer } from "../../../../../lib/data/membership";
import { writeKeyedNotes } from "../../../../../lib/data/memory";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { projectIdForOrg } from "../../../../../lib/data/projects";
import { draftToPayload } from "../../../../../lib/onboarding/quick-start";
import { briefSaveSchema, briefTurnSchema, parseForm, parseInput, urlInputSchema } from "../../../../../lib/validation";
import { saveIcpAction } from "../../settings/icp/actions";

/**
 * The project brief's writes. Three doors fill the form (the website, the
 * conversation, a pasted draft) and one action saves it, because a person
 * approves what Huntloop is told about their business.
 */

/**
 * Connect the project's website and read it. The reading is kept with the
 * product it describes, as onboarding keeps its own (0026), with each claim's
 * kind and source. What it says fills the form's gaps as suggestions; it
 * becomes the brief only when a person saves it.
 */
export async function connectWebsiteAction(org: string, url: string): Promise<ActionResult<undefined>> {
  const target = parseInput(urlInputSchema, url, "address");
  if (!target.ok) return fail(target.error);
  if (!canSpend(await currentViewer(org))) return fail("Your role is read-only, so it cannot run research.");
  if (!isAiConfigured()) {
    return fail("AI isn't switched on yet, so Huntloop can't read the site. You can fill in the brief below yourself.");
  }

  const outcome = await research(org, target.value, { ownSite: true });
  if (!outcome.ok) return fail(outcome.error);
  if (outcome.result.source !== "live") return fail("Huntloop could not read that site. You can fill in the brief below yourself.");
  const u = outcome.result.understanding;

  return mutate(org, "connectWebsite", async ({ db, orgId }) => {
    const projectId = await projectIdForOrg(db, orgId);
    const { row } = await briefProduct(db, orgId, projectId);
    /* The products are listed again from the new reading. What a person
       corrected or removed is theirs, as long as it is the same site. */
    const before = row?.research_is_live && sameSite(row.website, u.url) ? readBusiness(row.research) : null;
    const reading = { website: u.url, research: { ...u, ...(before ? { business: restartBusiness(before) } : {}) }, researched_at: new Date().toISOString(), research_is_live: true };
    const { error } = row
      ? await db.from("products").update(reading).eq("id", String(row.id)).eq("org_id", orgId)
      : await db
          .from("products")
          .insert({ org_id: orgId, name: u.companyName.slice(0, 160), ...reading, ...(projectId ? { project_id: projectId } : {}) });
    if (error) return fail(`The site was read but could not be saved: ${error.message}`);

    const open = findingsOf(u).filter((f) => f.kind === "unknown").length;
    revalidatePath(`/${org}`, "layout");
    return ok(
      undefined,
      open > 0
        ? `Read. ${open === 1 ? "One thing" : `${open} things`} the site doesn't say. A few questions will fill the rest.`
        : "Read. Check what it says below, then save the brief.",
    );
  });
}

function sameSite(a: unknown, b: string): boolean {
  const domain = typeof a === "string" ? canonicalizeDomain(a) : null;
  return Boolean(domain) && domain === canonicalizeDomain(b);
}

export interface BriefTurnView {
  state: BriefState;
  /** Null when there is nothing left to ask. */
  asked: BriefKey | null;
  question: string;
  replies: string[];
}

/**
 * One turn of the conversation. Code picks the topic and decides when it is
 * over; a model reads a free-text answer and words the next question. Opening
 * it, a yes and a skip need no model, and with no model at all every answer is
 * filed under the topic that was asked.
 */
export async function briefTurnAction(org: string, input: unknown): Promise<ActionResult<BriefTurnView>> {
  const parsed = parseForm(briefTurnSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const { state, asked, answer, turns } = parsed.value;
  const viewer = await currentViewer(org);
  if (!canSpend(viewer)) return fail("Your role is read-only, so it can't change the brief.");

  const plain = (next: BriefState, at: number): BriefTurnView => {
    const topic = nextBriefTopic(next, at);
    return topic
      ? { state: next, asked: topic.key, ...plainBriefQuestion(topic, next) }
      : { state: next, asked: null, question: "That's everything I need. Check the brief below, then save it.", replies: [] };
  };

  if (!answer || !asked) return ok(plain(state, turns));
  const short = shortBriefAnswer(state, asked, answer);
  if (short) return ok(plain(short, turns));

  const filed = fileBriefAnswer(state, asked, answer);
  const upcoming = nextBriefTopic(filed, turns);
  const [{ data: brief }, { data: icps }] = await Promise.all([getProjectBrief(org), listIcps(org)]);
  const turn = await askBrief(org, {
    project: brief.projectName,
    attributes: BRIEF_TOPICS.map((t) => ({ key: t.key, label: t.label, type: "text", required: t.required })),
    known: Object.fromEntries(
      Object.entries(state).map(([k, v]) => [k, { value: v.value, kind: v.kind, source: v.value === null ? "skipped" : v.kind === "fact" ? "answer" : "profile" }]),
    ),
    askKeys: upcoming ? [upcoming.key] : [],
    context: [
      ...(brief.website?.findings ?? []).map((f) => `Website, ${f.label} (${f.kind}): ${f.value}`),
      ...icps.slice(0, 3).map((i) => `Customer profile "${i.name}": ${[...i.segments, ...i.regions, ...i.sizes].join(", ") || "no detail yet"}`),
    ].slice(0, 20),
    lastAnswer: answer,
  });
  /* A refusal, a limit or no key never loses the answer: it is filed as typed. */
  if (!turn.ok || !turn.live) return ok(plain(filed, turns), turn.ok ? undefined : turn.error);

  const merged = mergeBriefTurn(state, turn.output.extracted, turn.output.skipped);
  /* The model found nothing in it: keep their words rather than ask again. */
  const next = merged[asked]?.kind === "fact" ? merged : fileBriefAnswer(merged, asked, answer);
  const topic = nextBriefTopic(next, turns);
  if (!topic) return ok(plain(next, turns));
  /* Its question was written for the topic code expected. If the answer also
     covered that one, ask the next in the catalogue's words. */
  return ok(
    topic.key === upcoming?.key
      ? { state: next, asked: topic.key, question: turn.output.question, replies: [...turn.output.quickReplies.slice(0, 4), "Skip this one"] }
      : plain(next, turns),
  );
}

/** Save the whole brief: product topics on the product, the rest as project notes. */
export async function saveBriefAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(briefSaveSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const values: BriefValues = parsed.value.values;

  return mutate(org, "saveBrief", async ({ db, orgId }) => {
    const projectId = await projectIdForOrg(db, orgId);
    if (projectId !== parsed.value.projectId) {
      return fail("You switched to another project since this page loaded. Reload it, so the brief goes to the right one.");
    }
    const value = (key: BriefKey) => cleanBriefValue(briefTopic(key), values[key] ?? "");

    const columns: Record<string, unknown> = {};
    for (const t of BRIEF_TOPICS) {
      if (t.store.kind !== "product") continue;
      const v = value(t.key);
      columns[t.store.column] = t.list ? v.split("\n").filter(Boolean) : v || null;
    }
    const { row } = await briefProduct(db, orgId, projectId);
    if (row) {
      const { error } = await db.from("products").update(columns).eq("id", String(row.id)).eq("org_id", orgId);
      if (error) return fail(`The brief could not be saved: ${error.message}`);
    } else if (value("sells")) {
      const project = projectId ? await db.from("projects").select("name").eq("id", projectId).maybeSingle() : null;
      const { error } = await db.from("products").insert({
        org_id: orgId,
        name: String((project?.data as { name?: string } | null)?.name ?? "Your product"),
        ...columns,
        ...(projectId ? { project_id: projectId } : {}),
      });
      if (error) return fail(`The brief could not be saved: ${error.message}`);
    } else {
      return fail("Say what you sell first. Everything else is judged against it.", { sells: "This can't be empty." });
    }

    const failed = await writeKeyedNotes(
      db,
      orgId,
      projectId,
      BRIEF_TOPICS.filter((t) => t.store.kind === "note").map((t) => {
        const v = value(t.key);
        return { key: briefNoteKey(t.key), content: v ? briefNoteText(t, v) : "", appliesTo: BRIEF_NOTE_TASKS };
      }),
    );
    if (failed) return fail(`What you sell was saved, but the rest was not: ${failed}`);

    revalidatePath(`/${org}`, "layout");
    return ok(undefined, "Brief saved. Scoring, matches and drafts use it from the next run.");
  });
}

export interface ProfileDraft {
  name: string;
  segments: string[];
  sizes: string[];
  regions: string[];
  triggers: string[];
  exclusions: string[];
}

/** A first customer profile from the saved brief. Returns it; saves nothing. */
export async function draftProfileAction(org: string): Promise<ActionResult<ProfileDraft>> {
  if (!canSpend(await currentViewer(org))) return fail("Your role is read-only, so it can't draft a profile.");
  const { data: brief } = await getProjectBrief(org);
  if (!brief.values.sells) return fail("Save the brief first, with what you sell.");
  if (!isAiConfigured()) return fail("AI isn't switched on yet. You can fill in the profile yourself.");
  const business = (await getBusiness(org)).data?.business;
  const products = business?.products ?? [];
  const trigger = brief.website?.findings.find((f) => f.field === "trigger" && f.kind !== "unknown");

  const outcome = await draft(org, {
    companyName: brief.projectName,
    sells: brief.values.sells,
    buyers: [brief.values.audience, buyersLine({ business })].filter(Boolean).join(" "),
    problem: brief.values.value ?? "",
    trigger: trigger?.value ?? "",
    products: products.slice(0, 12).map(productLine),
    role: null,
    goals: brief.values.objective ? [brief.values.objective] : [],
  });
  if (!outcome.ok) return fail(outcome.error);
  const p = draftToPayload(outcome.result.draft);
  const segments = [...new Set([...p.segments, ...p.industries])];
  return ok({
    name: (segments[0] ?? `${brief.projectName} customers`).slice(0, 160),
    segments,
    sizes: p.sizes,
    regions: p.regions,
    triggers: p.triggers,
    exclusions: p.exclusions,
  });
}

/** Create the profile a person has just read. The same write as Who buys it. */
export async function createDraftedProfileAction(org: string, profile: ProfileDraft): Promise<ActionResult<{ id: string }>> {
  if (!canWrite(await currentViewer(org))) return fail("Your role is read-only, so it cannot create a profile.");
  const { data: brief } = await getProjectBrief(org);
  return saveIcpAction(org, { ...profile, productId: brief.productId ?? "", exampleCompanies: [] });
}
