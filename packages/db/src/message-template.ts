/**
 * One message, many recipients, no model.
 *
 * A campaign step is written one of two ways, kept in `sequence_steps.template`:
 *
 *   mode "ai"        a model writes each message from the evidence (the
 *                    default, and what every step saved before this means)
 *   mode "template"  the words on the step are the message. Variables are
 *                    filled from the company and the person; `versions` give
 *                    an industry its own words
 *
 * The rule that keeps a template honest: a variable with nothing on file and
 * no fallback stops that one message and says what is missing. It never sends
 * "Hi ," and never guesses.
 */

export type MessageMode = "ai" | "template";

export interface TemplateVersion {
  /** Words that pick this version: "seafood, fishery". Matched on the company's industry and description. */
  industry: string;
  subject: string;
  body: string;
}

export interface StepTemplate {
  mode: MessageMode;
  subject: string;
  body: string;
  versions: TemplateVersion[];
}

export const MAX_VERSIONS = 10;

/** Every variable a template may use, and what it means to the person writing. */
export const TEMPLATE_VARIABLES = {
  company: "the company's name",
  first_name: "the person's first name",
  name: "the person's full name",
  title: "their job title",
  industry: "the company's industry",
  region: "its state or region",
  country: "its country",
} as const;
export type TemplateVariable = keyof typeof TEMPLATE_VARIABLES;
export type TemplateValues = Partial<Record<TemplateVariable, string | null>>;

const TAG = /\{\{\s*([^{}|]*?)\s*(?:\|\s*([^{}]*?)\s*)?\}\}/g;

const isVariable = (name: string): name is TemplateVariable => Object.hasOwn(TEMPLATE_VARIABLES, name);

/** Variables that do not exist, as typed, so a save can refuse them by name. */
export function unknownVariables(...texts: string[]): string[] {
  const bad = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(TAG)) if (!isVariable(m[1]!.toLowerCase())) bad.add(m[0]);
    /* A brace left over after the good tags is a typo that would be sent as it is. */
    const left = text.replace(TAG, "").match(/\{\{?[^\s{}]*\}?\}?/);
    if (left) bad.add(left[0]);
  }
  return [...bad];
}

/** A greeting reads naturally without a name, so these two need no fallback. */
const BUILT_IN: TemplateValues = { first_name: "there", name: "there" };

export function fillTemplate(text: string, values: TemplateValues): { text: string; missing: TemplateVariable[] } {
  const missing = new Set<TemplateVariable>();
  const filled = text.replace(TAG, (tag, raw: string, fallback: string | undefined) => {
    const name = raw.toLowerCase();
    if (!isVariable(name)) return tag;
    const value = values[name]?.trim() || fallback?.trim() || BUILT_IN[name];
    if (value) return value;
    missing.add(name);
    return tag;
  });
  return { text: filled, missing: [...missing] };
}

const simple = (s: string | null | undefined) => ` ${(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The version written for this company's industry, or the step's own words. First match wins. */
export function versionFor(
  step: Pick<StepTemplate, "subject" | "body" | "versions">,
  company: { industry: string | null; description: string | null },
): { subject: string; body: string; industry: string | null } {
  const about = simple(`${company.industry ?? ""} ${company.description ?? ""}`);
  for (const v of step.versions) {
    const terms = v.industry.split(",").map(simple).filter((t) => t.trim());
    if (terms.some((t) => about.includes(t) || about.includes(`${t.trimEnd()}s `))) {
      return { subject: v.subject || step.subject, body: v.body, industry: v.industry };
    }
  }
  return { subject: step.subject, body: step.body, industry: null };
}

/** `sequence_steps.template`, in whatever shape it was saved. */
export function readStepTemplate(value: unknown): StepTemplate {
  const t = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    mode: t.mode === "template" ? "template" : "ai",
    subject: str(t.subject),
    body: str(t.body),
    versions: (Array.isArray(t.versions) ? t.versions : [])
      .map((v) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {}))
      .map((v) => ({ industry: str(v.industry).trim(), subject: str(v.subject), body: str(v.body) }))
      .filter((v) => v.industry && v.body.trim())
      .slice(0, MAX_VERSIONS),
  };
}
