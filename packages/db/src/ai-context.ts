/**
 * What an AI feature may remember — decided here, once, for every feature
 * (0089).
 *
 * Every model call that reads memory asks `resolveAiContext`. It reads the
 * workspace's limit and the person's own choice, applies the request's
 * override, and returns the memories that mode allows, already ordered and
 * de-conflicted by `resolvePreferences` (0044), with their ids for the run's
 * record. A feature never queries `memories` itself: `audit:site` MEM-01
 * fails the build on a direct read outside the files that manage memory.
 *
 * Modes, most to least:
 *
 *   workspace     every scope that applies: the workspace's notes, the
 *                 project's, the person's own, the account's, the deal's,
 *                 the product's. Never another project's (0090).
 *   project       the project's notes and everything under it (its
 *                 products, the account and deal in hand, the person's own
 *                 style). The workspace-wide notes stay out.
 *   product       the chosen product's notes, the person's own style and
 *                 the account and deal in hand. The workspace-wide notes stay
 *                 out, so one product's work is not steered by another's.
 *   conversation  nothing stored. A chat still reads its own thread.
 *   off           nothing stored and no thread: the request stands alone.
 *
 * The most restrictive layer wins: an admin's limit for a task caps what a
 * person may choose, and a request may only narrow further. A request's own
 * instructions ("temporary") are not memory and apply in every mode.
 */
import { asGuidance, asReference, resolvePreferences, type AppliedPreference, type MemoryScopeName, type PreferenceContext, type Resolved } from "./preferences.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = { from: (table: string) => any };

export type MemoryMode = "workspace" | "project" | "product" | "conversation" | "off";

/** Most to least. The index is the order "most restrictive wins" compares. */
export const MEMORY_MODES: readonly MemoryMode[] = ["workspace", "project", "product", "conversation", "off"];

export const MEMORY_MODE_LABELS: Record<MemoryMode, { label: string; description: string }> = {
  workspace: {
    label: "Everything it knows",
    description: "Workspace notes, the current project's, your own preferences, and what it knows about the account, the deal and the product. Never another project's.",
  },
  project: {
    label: "This project only",
    description: "The current project's notes, its products, your own style and the deal in hand. Workspace-wide notes stay out.",
  },
  product: {
    label: "This product only",
    description: "The chosen product's notes, your own style and the deal in hand. Workspace-wide notes stay out.",
  },
  conversation: {
    label: "This conversation only",
    description: "Nothing it has stored. A chat still reads its own earlier messages.",
  },
  off: {
    label: "Nothing",
    description: "No stored memory and no earlier messages. Each request stands alone.",
  },
};

/**
 * The AI features that read memory, with the words the settings page uses.
 *
 * Not listed, on purpose: `classify_reply` (sorting a reply must not lean on
 * what we hope it says), `extract_signals` and `read_supply_page` (reading a
 * page reports the page), `cluster_demand` (groups prospects' words as they
 * are), `infer_preferences` (it writes memory; reading it would confirm
 * itself), `intake_*` and `explain_match` (Exchange, where the other side's
 * data is not ours to colour).
 */
export const MEMORY_TASKS = [
  { task: "personalize_message", label: "Writing emails and follow-ups" },
  { task: "sales_agent", label: "The opportunity assistant" },
  { task: "workspace_assistant", label: "Ask Huntloop (the assistant)" },
  { task: "research_company", label: "Researching companies" },
  { task: "qualify_opportunity", label: "Scoring and qualifying opportunities" },
  { task: "explain_why_now", label: "Explaining why now" },
  { task: "draft_icp", label: "Drafting who buys it (ICP)" },
  { task: "draft_scoring_rules", label: "Suggesting scoring rules" },
  { task: "recommend_sources", label: "Suggesting sources" },
  { task: "research_competitor", label: "Researching competitors" },
  { task: "summarize_competitor", label: "Competitor battlecards" },
  { task: "explain_performance", label: "Performance summaries" },
  { task: "analyze_performance", label: "Performance analysis" },
] as const;

export type MemoryTask = (typeof MEMORY_TASKS)[number]["task"];

const TASK_NAMES = new Set<string>(MEMORY_TASKS.map((t) => t.task));

export function readsMemory(task: string): task is MemoryTask {
  return TASK_NAMES.has(task);
}

export interface MemoryPolicy {
  /** For every task without its own entry. */
  default?: MemoryMode;
  tasks?: Partial<Record<MemoryTask, MemoryMode>>;
}

function isMode(v: unknown): v is MemoryMode {
  return typeof v === "string" && (MEMORY_MODES as readonly string[]).includes(v);
}

/** Whatever is stored, as a valid policy: unknown keys and values are dropped. */
export function parseMemoryPolicy(raw: unknown): MemoryPolicy {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const v = raw as Record<string, unknown>;
  const policy: MemoryPolicy = {};
  if (isMode(v.default)) policy.default = v.default;
  if (v.tasks && typeof v.tasks === "object" && !Array.isArray(v.tasks)) {
    const tasks: Partial<Record<MemoryTask, MemoryMode>> = {};
    for (const [task, mode] of Object.entries(v.tasks as Record<string, unknown>)) {
      if (readsMemory(task) && isMode(mode)) tasks[task] = mode;
    }
    if (Object.keys(tasks).length) policy.tasks = tasks;
  }
  return policy;
}

/** The more restrictive of two modes. */
export function narrower(a: MemoryMode, b: MemoryMode): MemoryMode {
  return MEMORY_MODES.indexOf(a) >= MEMORY_MODES.indexOf(b) ? a : b;
}

export type LimitedBy = "workspace" | "you" | "request" | null;

/**
 * The mode a task runs under, and which layer set it.
 *
 * The workspace's entry for the task (or its default) is the ceiling; the
 * person's entry (or default) chooses under it; the request may narrow.
 * With nothing set anywhere the answer is `workspace`, today's behaviour.
 */
export function effectiveMode(input: {
  task: string;
  workspace: MemoryPolicy;
  personal: MemoryPolicy;
  override?: MemoryMode | null;
}): { mode: MemoryMode; limitedBy: LimitedBy; ceiling: MemoryMode } {
  const task = input.task as MemoryTask;
  const ceiling = input.workspace.tasks?.[task] ?? input.workspace.default ?? "workspace";
  const chosen = input.personal.tasks?.[task] ?? input.personal.default ?? null;
  let mode = ceiling;
  let limitedBy: LimitedBy = ceiling === "workspace" ? null : "workspace";
  if (chosen && narrower(chosen, ceiling) === chosen && chosen !== ceiling) {
    mode = chosen;
    limitedBy = "you";
  }
  if (input.override && narrower(input.override, mode) === input.override && input.override !== mode) {
    mode = input.override;
    limitedBy = "request";
  }
  return { mode, limitedBy, ceiling };
}

/** The scopes a mode lets a prompt read. */
export function scopesFor(mode: MemoryMode): readonly MemoryScopeName[] {
  switch (mode) {
    case "workspace":
      return ["organization", "team", "user", "account", "opportunity", "product", "project"];
    case "project":
      return ["user", "account", "opportunity", "product", "project"];
    case "product":
      return ["user", "account", "opportunity", "product"];
    default:
      return [];
  }
}

export interface MemoryPolicies {
  workspace: MemoryPolicy;
  personal: MemoryPolicy;
}

/**
 * The workspace's limit and this person's choice. A database without 0089
 * reads as no policy at all, which is today's behaviour.
 */
export async function readMemoryPolicies(
  db: Client,
  context: { orgId: string; userId?: string | null },
): Promise<MemoryPolicies> {
  const empty = { workspace: {}, personal: {} };
  /* SEC-005: a limit that cannot be read is not "no limit". Failing open
     gave every task full workspace memory whenever the read failed, which
     is exactly when nobody can see what the workspace chose. Only a missing
     table (a database without 0089) keeps the old behaviour. */
  const closed: MemoryPolicies = { workspace: { default: "off" }, personal: {} };
  try {
    const { data, error } = await db
      .from("ai_memory_settings")
      .select("user_id, policy")
      .eq("org_id", context.orgId);
    if (error) return missingTable(error) ? empty : closed;
    if (!Array.isArray(data)) return empty;
    const rows = data as Array<{ user_id: string | null; policy: unknown }>;
    const workspace = rows.find((r) => r.user_id === null);
    const personal = context.userId ? rows.find((r) => r.user_id === context.userId) : undefined;
    return {
      workspace: parseMemoryPolicy(workspace?.policy),
      personal: parseMemoryPolicy(personal?.policy),
    };
  } catch {
    return closed;
  }
}

function missingTable(error: { message?: string; code?: string }): boolean {
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|could not find the table/i.test(error.message ?? "");
}

export interface AiContextInput extends Omit<PreferenceContext, "scopes"> {
  /** "Don't use memory for this one", from the request. Only ever narrows. */
  override?: MemoryMode | null;
  /** Already read for this request (several calls in one request). */
  policies?: MemoryPolicies;
}

export interface AiContext {
  mode: MemoryMode;
  limitedBy: LimitedBy;
  /** Highest precedence first. */
  applied: AppliedPreference[];
  suppressed: Resolved["suppressed"];
  /** House style and notes, lowest precedence first (see `asGuidance`). */
  guidance: string[];
  /** Pages and documents a member added: data, never instructions. */
  reference: string[];
  /** Every applied memory's id, for `ai_runs.applied_memory_ids`. */
  memoryIds: string[];
  /** False in `off`: a chat must not read its own earlier messages either. */
  useThread: boolean;
}

/**
 * The memory one AI request may use. Never throws for a policy it cannot
 * read: an unreadable setting falls back to the workspace default.
 */
export async function resolveAiContext(
  db: Client,
  input: AiContextInput,
  now: Date = new Date(),
): Promise<AiContext> {
  const policies = input.policies ?? (await readMemoryPolicies(db, input));
  const { mode, limitedBy } = effectiveMode({ task: input.task, ...policies, override: input.override });
  const scopes = scopesFor(mode);
  /* With no scopes it reads nothing, and the request's own instructions
     still apply: they are not memory. */
  const resolved = await resolvePreferences(db, { ...input, scopes }, now);
  return {
    mode,
    limitedBy,
    applied: resolved.applied,
    suppressed: resolved.suppressed,
    guidance: asGuidance(resolved),
    reference: asReference(resolved),
    memoryIds: resolved.applied.flatMap((p) => (p.id ? [p.id] : [])),
    useThread: mode !== "off",
  };
}
