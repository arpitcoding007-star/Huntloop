/**
 * The project brief: what Huntloop knows about the business it works for.
 *
 * One list of topics, filled from three doors (reading the website, the short
 * conversation, a draft written by the person's own AI assistant) and saved
 * once, by a person. It is not a new store. Five topics are columns on the
 * project's product (0002, 0091); the rest are project notes in `memories`
 * under a stable key, so they reach every prompt through `resolveAiContext`
 * like any other note, can be seen and deleted on the Memory screen, and obey
 * the memory settings.
 *
 * Pure: the screen, the conversation and the parser share it, and it is tested
 * without a database or a model.
 */

export type BriefKey =
  | "sells"
  | "audience"
  | "value"
  | "other_side"
  | "objective"
  | "business_model"
  | "positioning"
  | "proof"
  | "coming_up";

export type BriefColumn = "description" | "audience" | "value_props" | "positioning" | "proof_points";

export interface BriefTopic {
  key: BriefKey;
  /** The heading on the form, in the assistant's draft and in the conversation. */
  label: string;
  /** Asked when nothing is known. Also the form's hint. */
  question: string;
  /** Quick replies for the conversation when no model writes them. */
  replies: string[];
  /** The conversation asks for these before any other. */
  required: boolean;
  /** One per line rather than prose. */
  list: boolean;
  store: { kind: "product"; column: BriefColumn } | { kind: "note"; lead: string };
}

/** Required ones first: this is also the order the conversation asks in. */
export const BRIEF_TOPICS: readonly BriefTopic[] = [
  {
    key: "sells",
    label: "What you sell",
    question: "In one or two plain sentences, what do you sell?",
    replies: [],
    required: true,
    list: false,
    store: { kind: "product", column: "description" },
  },
  {
    key: "audience",
    label: "Who it's for",
    question: "Who buys it: what kind of company, and who in it?",
    replies: [],
    required: true,
    list: false,
    store: { kind: "product", column: "audience" },
  },
  {
    key: "other_side",
    label: "What the other side gets",
    question: "What does a company get from a first conversation with you, even if it never buys?",
    replies: ["A benchmark against their peers", "A second opinion on how they do it today", "A working demo on their own data"],
    required: true,
    list: false,
    store: { kind: "note", lead: "What a company gets from a first conversation with us" },
  },
  {
    key: "objective",
    label: "What you want next",
    question: "What do you want from the next three months?",
    replies: ["Our first ten customers", "More meetings with companies that fit", "A new market", "Larger deals"],
    required: true,
    list: false,
    store: { kind: "note", lead: "Our goal for the next few months" },
  },
  {
    key: "value",
    label: "Why they buy",
    question: "What gets better for a customer after they buy? One per line.",
    replies: ["It saves time", "It lowers cost", "It lowers risk", "It brings in revenue"],
    required: false,
    list: true,
    store: { kind: "product", column: "value_props" },
  },
  {
    key: "business_model",
    label: "How you charge",
    question: "How do you charge, and what is a typical deal worth?",
    replies: ["Monthly subscription", "Yearly contract", "Per project", "Pay for what they use"],
    required: false,
    list: false,
    store: { kind: "note", lead: "How we charge" },
  },
  {
    key: "positioning",
    label: "How you differ",
    question: "What would they use instead of you, and why are you the better choice?",
    replies: ["A spreadsheet or manual work", "An agency or consultant", "A larger software suite", "Something built in-house"],
    required: false,
    list: false,
    store: { kind: "product", column: "positioning" },
  },
  {
    key: "proof",
    label: "Proof you can point to",
    question: "Which customers, numbers or results can you point to? One per line.",
    replies: ["None yet"],
    required: false,
    list: true,
    store: { kind: "product", column: "proof_points" },
  },
  {
    key: "coming_up",
    label: "What's coming up",
    question: "What are you launching, changing or entering soon that a match should know about?",
    replies: ["Nothing new planned"],
    required: false,
    list: false,
    store: { kind: "note", lead: "Coming up for us" },
  },
];

export type BriefValues = Partial<Record<BriefKey, string>>;

export const MAX_BRIEF_VALUE = 1_500;
/** A pasted draft longer than this is not a brief. */
export const MAX_BRIEF_PASTE = 20_000;

/** The tasks a project note is for. Research about other companies is not one. */
export const BRIEF_NOTE_TASKS: readonly string[] = [
  "qualify_opportunity",
  "explain_why_now",
  "draft_icp",
  "draft_scoring_rules",
  "recommend_sources",
  "personalize_message",
  "sales_agent",
  "workspace_assistant",
  "analyze_performance",
];

const BY_KEY = new Map(BRIEF_TOPICS.map((t) => [t.key, t]));

export function briefTopic(key: BriefKey): BriefTopic {
  return BY_KEY.get(key)!;
}

export function isBriefKey(key: string): key is BriefKey {
  return BY_KEY.has(key as BriefKey);
}

/** The `memories.key` of a topic kept as a note. */
export function briefNoteKey(key: BriefKey): string {
  return `brief.${key}`;
}

export const BRIEF_NOTE_KEYS: readonly string[] = BRIEF_TOPICS.filter((t) => t.store.kind === "note").map((t) => briefNoteKey(t.key));

/** The note as a prompt and the Memory screen read it: it says what it is about. */
export function briefNoteText(topic: BriefTopic, value: string): string {
  return topic.store.kind === "note" ? `${topic.store.lead}: ${value}` : value;
}

/** The answer alone, out of a stored note. Text edited on Memory is kept whole. */
export function briefNoteValue(topic: BriefTopic, content: string): string {
  if (topic.store.kind !== "note") return content.trim();
  const lead = `${topic.store.lead}:`;
  return (content.startsWith(lead) ? content.slice(lead.length) : content).trim();
}

/** Trimmed, bounded, one blank line at most. Empty means not known. */
export function cleanBriefValue(topic: BriefTopic, value: string): string {
  const lines = value
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => (topic.list ? l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "") : l).trim());
  return (topic.list ? lines.filter(Boolean).join("\n") : lines.join("\n").replace(/\n{3,}/g, "\n\n")).trim().slice(0, MAX_BRIEF_VALUE);
}

export interface BriefGaps {
  /** Topics with nothing in them, in the order to ask. */
  missing: BriefTopic[];
  known: number;
  total: number;
  /** Every required topic is answered. */
  ready: boolean;
}

export function briefGaps(values: BriefValues): BriefGaps {
  const missing = BRIEF_TOPICS.filter((t) => !values[t.key]?.trim());
  return {
    missing,
    known: BRIEF_TOPICS.length - missing.length,
    total: BRIEF_TOPICS.length,
    ready: !missing.some((t) => t.required),
  };
}

/* ── A draft from the person's own AI assistant ──────────────────────────── */

/**
 * What a person pastes into their assistant. It asks for the same topics under
 * the same headings, says to leave out what it does not know, and to show the
 * draft first: the person, not the assistant, decides what Huntloop is told.
 */
export function assistantBriefPrompt(projectName: string): string {
  return [
    `Write a short brief about my business for Huntloop, a tool that finds companies worth contacting. The brief is for the project "${projectName.replace(/["\n]/g, " ").trim()}".`,
    "",
    "Use only what I have told you or what is in files I shared with you. If you do not know something, write \"Not known\" under its heading. Do not guess.",
    "Leave out anything confidential: passwords, personal details, customer names I have not made public, unreleased financials.",
    "",
    "Show me the brief so I can check it. I will copy it into Huntloop myself.",
    "",
    /* The headings come last: anything after them reads as the last one's answer. */
    "Use exactly these headings, with one to three plain sentences under each:",
    "",
    ...BRIEF_TOPICS.map((t) => `## ${t.label}\n(${t.question})`),
  ].join("\n");
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const LABELS = new Map<string, BriefKey>(BRIEF_TOPICS.map((t) => [norm(t.label), t.key]));

/** "Not known", "N/A", "None" and the like: the assistant had no answer. */
const NO_ANSWER = /^\(?(not known|unknown|n\/?a|not sure|not provided|not specified|none|tbd|-)\)?\.?$/i;

/** A line that is one of our headings, with whatever follows its colon. */
function heading(line: string): { key: BriefKey; rest: string } | null {
  const bare = line.replace(/^[\s#>*\-•]*(?:\d+[.)]\s*)?/, "").replace(/\*\*|__/g, "").trim();
  const whole = LABELS.get(norm(bare));
  if (whole) return { key: whole, rest: "" };
  const colon = bare.indexOf(":");
  if (colon < 1) return null;
  const key = LABELS.get(norm(bare.slice(0, colon)));
  return key ? { key, rest: bare.slice(colon + 1).trim() } : null;
}

export interface ParsedBrief {
  values: BriefValues;
  /** Topics whose heading was there with no answer, or not there at all. */
  missing: BriefTopic[];
}

/**
 * Reads a pasted brief by its headings. No model: text a person did not write
 * goes into a form they check, and is never followed as an instruction.
 */
export function parseAssistantBrief(text: string): ParsedBrief {
  const found = new Map<BriefKey, string[]>();
  let current: BriefKey | null = null;
  for (const line of text.slice(0, MAX_BRIEF_PASTE).replace(/\r\n?/g, "\n").split("\n")) {
    const h = heading(line);
    if (h) {
      /* A heading twice keeps the first answer, so a summary at the end
         cannot overwrite the section it summarises. */
      current = found.has(h.key) ? null : h.key;
      if (current) found.set(current, h.rest ? [h.rest] : []);
      continue;
    }
    /* Any other heading ends the section: its text belongs to nothing here. */
    if (/^\s*#{1,6}\s/.test(line) || /^\s*```/.test(line)) {
      current = null;
      continue;
    }
    if (current) found.get(current)!.push(line.replace(/\*\*|__/g, ""));
  }

  const values: BriefValues = {};
  for (const topic of BRIEF_TOPICS) {
    const lines = found.get(topic.key);
    if (!lines) continue;
    /* The prompt's own question, echoed back under its heading. */
    const value = cleanBriefValue(topic, lines.filter((l) => norm(l) !== norm(topic.question)).join("\n"));
    if (value && !NO_ANSWER.test(value)) values[topic.key] = value;
  }
  return { values, missing: BRIEF_TOPICS.filter((t) => !values[t.key]) };
}

/* ── What the website says ───────────────────────────────────────────────── */

/** One claim from `research_company`, as this file needs it. */
export interface BriefFinding {
  field: string;
  kind: "fact" | "inference" | "unknown";
  value: string;
  sourceUrl: string | null;
}

const FROM_SITE: Record<string, BriefKey> = {
  sells: "sells",
  buyers: "audience",
  business_model: "business_model",
  value: "value",
  positioning: "positioning",
  proof: "proof",
};

export interface SiteSuggestion {
  value: string;
  /** Read on a page, or concluded from it. Never merged: one needs checking. */
  kind: "fact" | "inference";
  sourceUrl: string | null;
}

/**
 * The topics a reading of the site answers. `offerings` joins "What you sell",
 * the problem solved stands in for "Why they buy" when the site states no
 * value of its own, and an `unknown` suggests nothing: it is a question to ask.
 */
export function suggestionsFromSite(findings: readonly BriefFinding[]): Partial<Record<BriefKey, SiteSuggestion>> {
  const out: Partial<Record<BriefKey, SiteSuggestion>> = {};
  const usable = findings.filter((f) => f.kind !== "unknown" && f.value.trim());
  const put = (key: BriefKey, f: BriefFinding) => {
    const before = out[key];
    out[key] = {
      value: cleanBriefValue(briefTopic(key), before ? `${before.value}\n\n${f.value}` : f.value),
      kind: before?.kind === "inference" || f.kind === "inference" ? "inference" : "fact",
      sourceUrl: before?.sourceUrl ?? f.sourceUrl,
    };
  };
  for (const f of usable) {
    const key = FROM_SITE[f.field];
    if (key) put(key, f);
  }
  const offerings = usable.find((f) => f.field === "offerings");
  if (offerings) put("sells", offerings);
  const problem = usable.find((f) => f.field === "problem");
  if (problem && !out.value) put("value", problem);
  return out;
}

/* ── The conversation ────────────────────────────────────────────────────── */

export interface BriefKnown {
  /** Null when the person skipped it. */
  value: string | null;
  /** An inference is a suggestion to confirm, never a settled answer. */
  kind: "fact" | "inference";
}
export type BriefState = Partial<Record<BriefKey, BriefKnown>>;

/** Long enough to fill a brief, short enough to finish. */
export const MAX_BRIEF_TURNS = 10;

/**
 * The topic to ask about next, or null when there is nothing left worth a
 * question: required gaps first, then suggestions nobody has confirmed, then
 * the rest. Decided here and not by the model, so it cannot stop early or
 * ask the same thing twice.
 */
export function nextBriefTopic(state: BriefState, turns: number): BriefTopic | null {
  if (turns >= MAX_BRIEF_TURNS) return null;
  const open = BRIEF_TOPICS.filter((t) => !state[t.key]);
  return (
    open.find((t) => t.required) ??
    BRIEF_TOPICS.find((t) => state[t.key]?.kind === "inference" && state[t.key]!.value !== null) ??
    open[0] ??
    null
  );
}

const CONFIRM = "Yes, that's right";
const SKIP = "Skip this one";
const YES = /^(yes|yep|yeah|correct|right|that's right|yes,? that's right|ok|okay)[.!]?$/i;
const PASS = /^(skip|skip this one|pass|not sure|i don't know|don't know|no idea|none yet|nothing new planned)[.!]?$/i;

/** The question without a model: the catalogue's own, or the suggestion to check. */
export function plainBriefQuestion(topic: BriefTopic, state: BriefState): { question: string; replies: string[] } {
  const known = state[topic.key];
  if (known?.kind === "inference" && known.value) {
    const short = known.value.replace(/\s+/g, " ").slice(0, 280).replace(/[\s.]+$/, "");
    return {
      question: `${topic.label}: we have “${short}”. Is that right? If not, type what is.`,
      replies: [CONFIRM, SKIP],
    };
  }
  return { question: topic.question, replies: [...topic.replies.slice(0, 4), SKIP] };
}

/**
 * An answer that needs no reading: a yes to a suggestion, or a skip. Null for
 * anything else. Saves a model call and cannot be misread.
 */
export function shortBriefAnswer(state: BriefState, key: BriefKey, answer: string): BriefState | null {
  const said = answer.trim().replace(/[’]/g, "'");
  const known = state[key];
  if (YES.test(said) && known?.kind === "inference" && known.value) return { ...state, [key]: { value: known.value, kind: "fact" } };
  if (PASS.test(said)) return { ...state, [key]: { value: null, kind: "fact" } };
  return null;
}

/** The whole answer, filed under the topic that was asked. */
export function fileBriefAnswer(state: BriefState, key: BriefKey, answer: string): BriefState {
  const value = cleanBriefValue(briefTopic(key), answer);
  return value ? { ...state, [key]: { value, kind: "fact" } } : state;
}

/** One model-read turn. What a person said is never replaced by a guess. */
export function mergeBriefTurn(
  state: BriefState,
  extracted: readonly { key: string; value: string; kind: "fact" | "inference" }[],
  skipped: readonly string[],
): BriefState {
  const next: BriefState = { ...state };
  for (const e of extracted) {
    if (!isBriefKey(e.key)) continue;
    const before = next[e.key];
    if (before?.kind === "fact" && before.value !== null && e.kind === "inference") continue;
    const topic = briefTopic(e.key);
    const value = cleanBriefValue(topic, topic.list ? e.value.replace(/;\s+/g, "\n") : e.value);
    if (value) next[e.key] = { value, kind: e.kind };
  }
  for (const key of skipped) {
    if (isBriefKey(key) && !(next[key]?.kind === "fact")) next[key] = { value: null, kind: "fact" };
  }
  return next;
}

export function briefValuesOf(state: BriefState): BriefValues {
  const out: BriefValues = {};
  for (const t of BRIEF_TOPICS) {
    const v = state[t.key]?.value;
    if (v) out[t.key] = v;
  }
  return out;
}
