/**
 * `organizations.settings`, given a shape.
 *
 * ── Why the column stayed opaque until now ───────────────────────────────
 *
 * `lib/data/organization.ts` says it plainly: nothing read a key out of
 * `settings`, and inventing a contract for a column no screen consumes is how
 * you end up with a shape the first real requirement contradicts. That was the
 * right call while it was true. It stopped being true when three things needed
 * org-level configuration at once — outreach tone, named competitors, and the
 * backlog cap `0010` added — and the alternative was three new columns on
 * `organizations` for values that are read once per message and never queried.
 *
 * So the shape is defined here, in one place, with a parser that treats every
 * key as optional and every malformed value as absent. Not in `apps/web`,
 * because the SQL in `0010` reads `settings -> 'engine' ->> 'backlogCap'` and
 * the job runner reads the voice block: three readers, one definition.
 *
 * ── The parsing rule ─────────────────────────────────────────────────────
 *
 * Never throw. A settings blob is written by a form and read by a scheduled
 * job that runs at three in the morning, and a job that dies on an unexpected
 * key would take an org's engine down for a value nothing depends on. Every
 * field falls back to its default independently, so one bad key costs that key
 * and nothing else.
 */

import { isDepth, type ResearchDepth } from "./depth.ts";

/**
 * How outreach should sound.
 *
 * A closed set rather than free text, because this is rendered into a prompt
 * as an instruction and free text there is an injection surface on a field an
 * admin fills in — small, but real, and there is no expressive loss: anything
 * more specific than these five belongs in `memories`, which is the freeform
 * house-style store and is already read into the same `guidance` array.
 */
export const ORG_TONES = ["direct", "warm", "formal", "technical", "plain"] as const;

export type OrgTone = (typeof ORG_TONES)[number];

export interface OrgVoice {
  tone: OrgTone | null;
  /** Named competitors. Context, not exclusions — see `OrgProfile` below. */
  competitors: string[];
  /** Where this org sells. Used as context, never as a hard filter. */
  targetRegions: string[];
}

export interface OrgEngineSettings {
  /**
   * Standing un-worked opportunities allowed before discovery pauses.
   *
   * Null means the org has not set one and `0010`'s default of 250 applies.
   * Zero means unlimited, which is a real answer an operator may want and is
   * deliberately distinguishable from "not set".
   */
  backlogCap: number | null;
  /** How many found companies a model reads (`depth.ts`). Null: Huntloop recommends one from the profile. */
  depth: ResearchDepth | null;
}

/**
 * Facts about the sender that the law requires every message to carry.
 *
 * ── Why the postal address lives here ────────────────────────────────────
 *
 * CAN-SPAM §7704(a)(5) requires a valid physical postal address in every
 * commercial email; CASL requires the sender's mailing address alongside
 * identification. `send_message` appended an unsubscribe line and nothing
 * else, and no column anywhere in the schema could have held an address even
 * if the footer had wanted one — so every message this product sent was
 * missing a mandatory element, and the gap was in the data model rather than
 * in the template.
 *
 * It sits in `settings` for exactly the reason `saveOrgProfileAction` gives
 * for the voice block: it is read once per message and never queried, and a
 * new column on the tenant root for that is the worse trade.
 *
 * Free text, and a single string rather than parsed lines, because postal
 * formats are not a schema. Twelve countries order the parts differently and
 * a structured address form would be wrong in most of them. The only rule
 * enforced is that it is long enough to plausibly be an address, which is the
 * most a validator can honestly assert about one.
 */
export interface OrgComplianceSettings {
  /**
   * The sender's physical postal address, rendered into every outbound
   * message footer. Null means not configured, and `send_message` refuses to
   * send rather than sending without it.
   */
  postalAddress: string | null;
}

/**
 * How "Needs you" decides an account has gone quiet (0037, COMMAND.md §16.3-B).
 *
 * In business days, because a message sent on Friday has not been ignored by
 * Monday morning. Null means the org has not chosen and the product default
 * (`DEFAULT_QUIET_AFTER_BUSINESS_DAYS`) applies — kept distinct from a chosen
 * value for the same reason the backlog cap is.
 */
export interface OrgFollowupSettings {
  quietAfterBusinessDays: number | null;
}

/** The product default when a workspace has not chosen. */
export const DEFAULT_QUIET_AFTER_BUSINESS_DAYS = 4;

/**
 * A trigger older than this no longer makes an opportunity timely. The one
 * window every surface uses (FLOW-001): the Stale view, the recommended
 * action and its "Based on" line, and the daily ageing of a hot verdict
 * (FLOW-002, `age_priorities`).
 */
export const TIMELY_TRIGGER_DAYS = 90;
/** Bounds on the follow-up setting: one business day to a month of them. */
export const QUIET_AFTER_RANGE = { min: 1, max: 20 } as const;

/**
 * The workspace's own targets, per person (COMMAND.md §16.3-E). Shown as pace
 * on the Performance screen, never as a leaderboard. Null means no goal set,
 * and the screen shows the count without a target rather than against zero.
 */
export interface OrgGoals {
  touchesPerWeek: number | null;
  meetingsPerMonth: number | null;
}

export const GOAL_RANGE = { touchesPerWeek: 500, meetingsPerMonth: 200 } as const;

export interface OrgProfile {
  voice: OrgVoice;
  engine: OrgEngineSettings;
  compliance: OrgComplianceSettings;
  followup: OrgFollowupSettings;
  goals: OrgGoals;
  /**
   * `settings.learning` (0081), carried through as stored. Parsed and bounded
   * by `parseLearningSettings`; kept here only so that saving any other
   * setting does not silently drop it.
   */
  learning: Record<string, unknown>;
}

/**
 * The shortest string this will accept as a postal address.
 *
 * Deliberately crude. A validator cannot tell a real address from a plausible
 * one, and pretending otherwise would reject valid addresses in formats
 * nobody here anticipated. What it can do is catch the empty string and the
 * single word, which are the two ways this field gets filled in to make a
 * form stop complaining.
 */
export const MIN_POSTAL_ADDRESS_LENGTH = 10;

export function parseOrgProfile(settings: unknown): OrgProfile {
  const root = object(settings);
  const voice = object(root.voice);
  const engine = object(root.engine);
  const compliance = object(root.compliance);
  const followup = object(root.followup);
  const goals = object(root.goals);
  const learning = object(root.learning);

  const tone = typeof voice.tone === "string" && isOrgTone(voice.tone) ? voice.tone : null;

  return {
    voice: {
      tone,
      competitors: strings(voice.competitors),
      targetRegions: strings(voice.targetRegions),
    },
    engine: { backlogCap: cap(engine.backlogCap), depth: isDepth(engine.depth) ? engine.depth : null },
    compliance: { postalAddress: address(compliance.postalAddress) },
    followup: { quietAfterBusinessDays: quietAfter(followup.quietAfterBusinessDays) },
    goals: {
      touchesPerWeek: goal(goals.touchesPerWeek, GOAL_RANGE.touchesPerWeek),
      meetingsPerMonth: goal(goals.meetingsPerMonth, GOAL_RANGE.meetingsPerMonth),
    },
    learning: { ...learning },
  };
}

/**
 * The profile, back into the jsonb column.
 *
 * Empty values are omitted rather than stored as nulls, so `settings` stays a
 * record of what somebody actually configured. It matters for the backlog cap
 * specifically: `0010`'s SQL distinguishes an absent key (use the default of
 * 250) from an explicit `0` (unlimited), and writing `"backlogCap": null`
 * would make the two indistinguishable to a `->>` that returns SQL NULL for
 * both.
 */
export function serializeOrgProfile(profile: OrgProfile): Record<string, unknown> {
  const voice: Record<string, unknown> = {};
  if (profile.voice.tone) voice.tone = profile.voice.tone;
  if (profile.voice.competitors.length) voice.competitors = profile.voice.competitors;
  if (profile.voice.targetRegions.length) voice.targetRegions = profile.voice.targetRegions;

  const engine: Record<string, unknown> = {};
  if (profile.engine.backlogCap !== null) engine.backlogCap = profile.engine.backlogCap;
  if (profile.engine.depth) engine.depth = profile.engine.depth;

  const compliance: Record<string, unknown> = {};
  if (profile.compliance.postalAddress) {
    compliance.postalAddress = profile.compliance.postalAddress;
  }

  const followup: Record<string, unknown> = {};
  if (profile.followup.quietAfterBusinessDays !== null) {
    followup.quietAfterBusinessDays = profile.followup.quietAfterBusinessDays;
  }

  const goals: Record<string, unknown> = {};
  if (profile.goals.touchesPerWeek !== null) goals.touchesPerWeek = profile.goals.touchesPerWeek;
  if (profile.goals.meetingsPerMonth !== null) goals.meetingsPerMonth = profile.goals.meetingsPerMonth;

  const out: Record<string, unknown> = {};
  if (Object.keys(voice).length) out.voice = voice;
  if (Object.keys(goals).length) out.goals = goals;
  if (Object.keys(followup).length) out.followup = followup;
  if (Object.keys(engine).length) out.engine = engine;
  if (Object.keys(compliance).length) out.compliance = compliance;
  if (Object.keys(profile.learning ?? {}).length) out.learning = profile.learning;
  return out;
}

/**
 * The voice profile as guidance lines for `personalize_message`.
 *
 * Written as instructions rather than as data, because `guidance` is a
 * `string[]` that the task treats as house style overriding its own prompt.
 * Returning `["direct"]` would be a word with no verb attached, and the model
 * would have to guess what to do with it.
 *
 * Competitors are given as context and explicitly not as a prohibition. "Do
 * not mention Acme" is a rule somebody may want and is not one this field
 * implies — a salesperson naming a competitor the prospect already uses is
 * often the whole point of the email. Anything stronger belongs in `memories`,
 * where it is written as a sentence by the person who means it.
 */
export function voiceGuidance(voice: OrgVoice): string[] {
  const lines: string[] = [];

  if (voice.tone) lines.push(TONE_INSTRUCTION[voice.tone]);

  if (voice.competitors.length) {
    lines.push(
      `This company competes with ${list(voice.competitors)}. Do not claim to be ` +
        `better than any of them. That is a claim about a product you have no ` +
        `evidence for. Naming one is fine where the recipient plainly uses it.`,
    );
  }

  if (voice.targetRegions.length) {
    lines.push(
      `They sell into ${list(voice.targetRegions)}. Match spelling and date ` +
        `conventions to the recipient's region rather than to ours.`,
    );
  }

  return lines;
}

/** The sender's own profile fields (0102) that shape how an email sounds. */
export interface SenderProfile {
  jobTitle: string | null;
  seniority: string | null;
}

/**
 * Who the email goes out as, as one guidance line for `personalize_message`.
 *
 * A VP and a new SDR who send the same words read differently: the first
 * reads as a peer, the second as someone overstating their authority. The
 * job title is the person's own words (0102 accepts any title), so it is
 * passed as data inside the sentence, clipped and on one line. The seniority
 * is derived from it and only picks which register to ask for.
 *
 * Returned first among the house-style lines, so the workspace's voice and
 * every memory a person wrote come after it and win where they disagree: a
 * stated preference always beats an inference from a job title.
 */
export function senderGuidance(sender: SenderProfile | null): string[] {
  const title = sender?.jobTitle?.replace(/\s+/g, " ").trim().slice(0, 120) ?? "";
  const register = sender?.seniority ? SENIORITY_REGISTER[sender.seniority] : undefined;
  if (!title && !register) return [];
  const who = title ? `The sender's job title is "${title}".` : "";
  return [[who, register ?? "Write in a way that fits that role."].filter(Boolean).join(" ")];
}

const LEADER =
  "Write as a peer to the recipient's leadership: brief, about outcomes for their business, no feature lists, and never ask for permission to follow up.";
const MANAGER = "Write as a practitioner who runs a team: practical and specific about how the work gets done.";
const PRACTITIONER =
  "Write as a practitioner: helpful and specific. Do not speak for the company's leadership or promise terms; offer to bring in a colleague when a decision needs one.";

const SENIORITY_REGISTER: Record<string, string> = {
  owner: LEADER,
  c_level: LEADER,
  vp: LEADER,
  head: LEADER,
  director: MANAGER,
  manager: MANAGER,
  senior: PRACTITIONER,
  individual: PRACTITIONER,
  entry: PRACTITIONER,
  intern: PRACTITIONER,
};

const TONE_INSTRUCTION: Record<OrgTone, string> = {
  direct: "Write plainly and get to the point in the first sentence. No preamble.",
  warm: "Write like a person who is genuinely interested, without flattery or exclamation marks.",
  formal: "Keep it formal: full sentences, no contractions, no slang. Still short.",
  technical:
    "Write for an engineer. Be concrete and specific about mechanism; skip anything that reads as marketing.",
  plain:
    "Use plain words. No jargon, no abstract nouns, nothing that would need explaining out loud.",
};

/* ── Parsing helpers ─────────────────────────────────────────────────────── */

export function isOrgTone(value: string): value is OrgTone {
  return (ORG_TONES as readonly string[]).includes(value);
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const s = String(item).trim();
    // Deduped case-insensitively but stored as typed: a list rendered into a
    // prompt twice reads as emphasis the user did not intend.
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
  }
  return out.slice(0, 20);
}

/**
 * A postal address, or null.
 *
 * Whitespace is collapsed but newlines are kept: an address is a block, and
 * flattening it to one line would make the footer read as a run-on. Anything
 * shorter than `MIN_POSTAL_ADDRESS_LENGTH` after trimming is treated as
 * absent rather than as a short address, so a stray character cannot satisfy
 * the send precondition.
 */
function address(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return trimmed.length >= MIN_POSTAL_ADDRESS_LENGTH ? trimmed.slice(0, 500) : null;
}

function cap(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function list(values: string[]): string {
  if (values.length === 1) return values[0]!;
  return `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`;
}

/** Whole business days within `QUIET_AFTER_RANGE`, or null. */
function quietAfter(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n)) return null;
  if (n < QUIET_AFTER_RANGE.min || n > QUIET_AFTER_RANGE.max) return null;
  return n;
}

/** A positive whole number up to `max`, or null. */
function goal(value: unknown, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max) return null;
  return n;
}
