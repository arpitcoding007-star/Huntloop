"use server";

import { must } from "@huntloop/db";
import { revalidatePath } from "next/cache";
import { InvalidRuleError, applyRules, validateExpression, validateRule } from "@huntloop/db/rules";
import type { RuleExpression, RulePriority } from "@huntloop/db/rules";
import type { IcpSummary } from "@huntloop/ai";
import { draft } from "../../../../../lib/ai/rules";
import { isEngineRunning, requestRecompute } from "../../../../../lib/data/engine";
import {
  currentUserId,
  fail,
  mutate,
  ok,
  type ActionResult,
} from "../../../../../lib/data/org";
import { parseForm, scoringRuleSchema, uuidSchema } from "../../../../../lib/validation";
import { recordAudit } from "../../../../../lib/data/audit";
import { learningSettings, openExperiments, startRuleTest } from "../../../../../lib/data/experiment-tests";

/**
 * Scoring rules — the write side of `0003`'s table, made evaluable by `0010`.
 *
 * ── Nothing here activates anything by accident ──────────────────────────
 *
 * A drafted rule is stored inactive and stays inactive until somebody presses
 * a button whose only job is to activate it. That is one action, separate from
 * the one that created the row, and it is the whole design.
 *
 * The reference system Huntloop is a second draft of got this wrong twice in
 * the same product. Onboarding drafted rules as `pending_approval` and then
 * bulk-activated every remaining one when the user clicked Finish — so the
 * cheapest path through the screen approved everything. The learning loop
 * skipped the pending state entirely and inserted its proposals as active on
 * the first click. Both are the same failure: making "approve everything" the
 * default action of a screen whose purpose is to make somebody choose.
 *
 * ── Validation happens through the engine's own function ─────────────────
 *
 * `validateExpression` is the same code `score_opportunity` runs and the same
 * code the drafting task's `parse()` runs. There is deliberately no second
 * definition of "a valid rule" here, because the one that decides whether a
 * rule *fires* would not be it.
 */

export interface RuleInput {
  id?: string;
  name: string;
  effect: "adjust" | "veto" | "floor";
  weight: number | null;
  floorPriority: "hot" | "warm" | "watch" | null;
  intent: "prioritize" | "reject" | "boost" | "penalty" | null;
  rationale?: string;
  expression: unknown;
}

/**
 * Draft a starting policy.
 *
 * Writes every proposal inactive. Returns how many, rather than the rules
 * themselves, because the screen re-reads them from the database — which is
 * what makes them survive a navigation, and what makes the review screen and
 * the engine agree about what exists.
 */
export async function draftRulesAction(
  org: string,
): Promise<ActionResult<{ drafted: number; source: "live" | "unconfigured" }>> {
  return mutate(org, "draftRules", async ({ db, orgId }) => {
    /* Read inside `mutate` rather than through the loader above it, because
       the rules being written need the ICP's *id* to be scoped to it and
       `getActiveIcp` returns the flattened summary the model is given. One
       query answers both. */
    const { data: icpRow } = await must(
      db
        .from("icps")
        .select("id, criteria, negative_criteria, products(description)")
        .eq("org_id", orgId)
        .eq("is_active", true)
        .is("deleted_at", null)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
      "your customer profile",
    );

    if (!icpRow) {
      return fail(
        "There's no active ideal customer profile to draft from. Define one under Settings → Who buys it first.",
      );
    }

    const icp = { id: String(icpRow.id), ...toSummary(icpRow) };

    const { data: existingRows } = await must(
      db
        .from("scoring_rules")
        .select("name, rationale")
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .limit(50),
      "your scoring rules",
    );

    const existing = (existingRows ?? []).map((row) => ({
      name: String(row.name ?? ""),
      description: String(row.rationale ?? ""),
    }));

    const outcome = await draft(org, icp, existing);
    if (!outcome.ok) return fail(outcome.error);

    /* PANEL-406. Unconfigured, the wrapper returns template rules as a
       success. Inserted here they would sit in the live table as
       `origin: 'drafted'` — proposals the model never made, one click from
       active. Same refusal as `refreshWhyNowAction`. */
    if (outcome.result.source !== "live") {
      return fail(
        "AI isn't switched on yet, so no rules can be drafted from your customer profile. " +
          "Nothing was saved. You can still write rules by hand.",
      );
    }

    const rules = outcome.result.rules;
    if (!rules.length) {
      /* An empty draft is a real answer and the task's prompt says so twice.
         Reported as success with a count of zero rather than as a failure,
         because "your profile is too thin to support a specific rule" is
         information about the profile, not about the run. */
      return ok(
        { drafted: 0, source: outcome.result.source },
        "Nothing specific enough to propose. Add more detail to the customer profile (segments, sizes, triggers) and try again.",
      );
    }

    const { error } = await db.from("scoring_rules").insert(
      rules.map((rule) => ({
        org_id: orgId,
        icp_id: icp.id,
        name: rule.name,
        expression: rule.expression,
        effect: rule.effect,
        weight: rule.weight,
        floor_priority: rule.floorPriority,
        intent: rule.intent,
        rationale: rule.rationale,
        basis: rule.basis,
        origin: "drafted",
        // The one line that matters most in this file.
        is_active: false,
        proposed_at: new Date().toISOString(),
      })),
    );

    if (error) return fail(`Those proposals could not be saved: ${error.message}`);

    revalidatePath(`/${org}/settings/scoring`);
    return ok(
      { drafted: rules.length, source: outcome.result.source },
      `${rules.length} rule${rules.length === 1 ? "" : "s"} proposed. None is active until you activate it.`,
    );
  });
}

/**
 * Save a rule the workspace's own corrections suggest (ML-23), inactive.
 *
 * Only the industry comes from the browser; the rule is recomputed here from
 * the corrections on file, so nothing the page sent becomes policy, and a
 * suggestion that no longer holds is refused rather than saved.
 */
export async function proposeRuleFromCorrectionsAction(org: string, industry: string): Promise<ActionResult<{ id: string }>> {
  return mutate(org, "proposeRuleFromCorrections", async ({ db, orgId }) => {
    const { ruleSuggestions } = await import("../../../../../lib/data/rule-suggestions");
    const wanted = String(industry ?? "").trim().toLowerCase();
    const suggestion = (await ruleSuggestions(db, orgId)).find((s) => s.industry.toLowerCase() === wanted);
    if (!suggestion) return fail("That suggestion no longer holds. The corrections behind it changed, or a rule already covers it.");
    const { data, error } = await db
      .from("scoring_rules")
      .insert({
        org_id: orgId,
        name: suggestion.name,
        expression: suggestion.expression,
        effect: suggestion.effect,
        weight: suggestion.weight,
        floor_priority: suggestion.floorPriority,
        intent: suggestion.intent,
        rationale: suggestion.rationale,
        basis: `${suggestion.count} priority corrections`,
        origin: "learned",
        is_active: false,
        proposed_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error || !data) return fail(`That rule could not be saved: ${error?.message ?? "no row"}`);
    revalidatePath(`/${org}/settings/scoring`);
    return ok({ id: String(data.id) }, "Proposed, not active. Preview it under Waiting for you, then activate it if it is right.");
  });
}

/** Create or edit a rule by hand. Always lands inactive when it is new. */
export async function saveRuleAction(
  org: string,
  input: RuleInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(scoringRuleSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  let expression: RuleExpression;
  try {
    expression = validateExpression(value.expression);
  } catch (e) {
    if (e instanceof InvalidRuleError) {
      return fail("That condition isn't one this rule language can evaluate.", {
        expression: e.message,
      });
    }
    throw e;
  }

  /* The effect/argument pairing, checked here so the message names the field
     rather than the constraint. `scoring_rules_effect_arguments` in `0010` is
     what actually holds — this is what makes the refusal readable. */
  const pairing = checkPairing(value.effect, value.weight, value.floorPriority);
  if (pairing) return fail(pairing.message, pairing.fieldErrors);

  /* What is left after the pairing — today, the cap on conditions. */
  try {
    validateRule({
      ...value,
      expression,
      weight: value.effect === "adjust" ? value.weight : null,
      floorPriority: value.effect === "floor" ? value.floorPriority : null,
    });
  } catch (e) {
    if (e instanceof InvalidRuleError) return fail(e.message, { expression: e.message });
    throw e;
  }

  return mutate(org, "saveRule", async ({ db, orgId }) => {
    const row = {
      org_id: orgId,
      name: value.name,
      expression,
      effect: value.effect,
      weight: value.effect === "adjust" ? value.weight : null,
      floor_priority: value.effect === "floor" ? value.floorPriority : null,
      intent: value.intent,
      rationale: value.rationale || null,
    };

    if (value.id) {
      const { data: saved, error } = await db
        .from("scoring_rules")
        .update(row)
        .eq("id", value.id)
        .eq("org_id", orgId)
        .is("deleted_at", null)
        .select("is_active")
        .maybeSingle();
      if (error) return fail(`That rule could not be saved: ${error.message}`);
      if (!saved) return fail("That rule no longer exists.");

      revalidatePath(`/${org}/settings/scoring`);
      /* An edit to a live rule stays live (M-15) — said so, rather than the
         "nothing changes until you turn it on" that only holds for new rules. */
      return ok(
        { id: value.id },
        saved.is_active
          ? "Rule saved. It is on, so the change applies the next time a company " +
              "is scored. Use Rescore all to apply it to opportunities you already have."
          : "Rule saved. It is off, so nothing changes until you turn it on.",
      );
    }

    const { data, error } = await db
      .from("scoring_rules")
      .insert({ ...row, origin: "user", is_active: false, proposed_at: new Date().toISOString() })
      .select("id")
      .single();

    if (error) return fail(`That rule could not be saved: ${error.message}`);

    revalidatePath(`/${org}/settings/scoring`);
    return ok(
      { id: String(data.id) },
      "Rule saved, and not yet active. Activate it when you're happy with what it says.",
    );
  });
}

/**
 * Activate or deactivate one rule.
 *
 * One rule per call, deliberately. There is no "activate all", and adding one
 * would recreate the reference system's central failure — a review screen
 * whose fastest path is to approve everything is not a review screen.
 */
export async function setRuleActiveAction(
  org: string,
  id: string,
  active: boolean,
): Promise<ActionResult<undefined>> {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) return fail("That rule reference isn't valid.");

  return mutate(org, "setRuleActive", async ({ db, orgId }) => {
    const userId = await currentUserId(db);

    const { error } = await db
      .from("scoring_rules")
      .update(
        active
          ? { is_active: true, approved_by: userId, approved_at: new Date().toISOString() }
          : /* Deactivating clears the approval, so `approved_at` always means
               "the moment this became live" rather than "the last time anybody
               looked at it". A rule reactivated later is a new decision. */
            { is_active: false, approved_by: null, approved_at: null },
      )
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null);

    if (error) return fail(`That rule could not be changed: ${error.message}`);

    revalidatePath(`/${org}/settings/scoring`);
    return ok(
      undefined,
      active
        ? "Rule activated. It applies from the next time a company is scored. " +
          "Use Rescore all to apply it to opportunities you already have."
        : "Rule deactivated. Existing scores are unchanged.",
    );
  });
}

/**
 * Rescore every opportunity against the rules and profile as they stand now.
 *
 * ── Why this is a button rather than something a rule edit does ──────────
 *
 * §11 keeps a person in front of anything that moves opportunities between
 * bands, and this moves all of them. Firing it automatically on every rule
 * change would also make editing three rules cost three full recomputations —
 * one model call per opportunity, each — when the customer meant to make one
 * change and see the result.
 *
 * The honest cost is stated on the screen. What is deliberately NOT offered is
 * a preview of how many opportunities would change band, because computing it
 * means running the model over every one of them, which *is* the
 * recomputation. A deterministic preview over the stored model scores is
 * possible for a pure rule change and is the natural next step; presenting one
 * that quietly ignored the model half would be a number nobody measured.
 */
export async function recomputeScoresAction(org: string): Promise<ActionResult<undefined>> {
  return mutate(org, "recomputeScores", async ({ db, orgId }) => {
    if (!isEngineRunning()) {
      /* The same refusal `scanNowAction` makes, for the same reason: queueing
         into a queue nobody drains reports success and leaves the user
         waiting. */
      return fail(
        "Automatic scoring isn't switched on yet, so a rescore would only wait. " +
          "Your rules are saved and apply as soon as it is on.",
      );
    }

    const id = await requestRecompute(db, orgId, "rule_change");
    revalidatePath(`/${org}/settings/scoring`);

    if (!id) {
      /* `0023`'s partial unique index refused it because one is already live.
         Not a failure — it is the answer to "is it running?". */
      return ok(undefined, "A rescore is already running. This one was not started twice.");
    }

    return ok(
      undefined,
      "Rescoring started. It runs in batches and every opportunity keeps its " +
        "current score until its new one is computed.",
    );
  });
}

/**
 * Discard a rule or a proposal.
 *
 * Soft, for the reason `deleteMemoryAction` gives: the partial index the
 * engine reads is `where is_active and deleted_at is null`, so this leaves the
 * evaluator immediately, and a rule removed by mistake is recoverable by
 * somebody with SQL access. What it is not is recoverable through the product,
 * which is the right level of friction for undoing a deletion nobody has
 * complained about yet.
 */
export async function deleteRuleAction(
  org: string,
  id: string,
): Promise<ActionResult<undefined>> {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) return fail("That rule reference isn't valid.");

  return mutate(org, "deleteRule", async ({ db, orgId }) => {
    const { error } = await db
      .from("scoring_rules")
      .update({ deleted_at: new Date().toISOString(), is_active: false })
      .eq("id", parsed.data)
      .eq("org_id", orgId);

    if (error) return fail(`That rule could not be removed: ${error.message}`);

    revalidatePath(`/${org}/settings/scoring`);
    return ok(undefined, "Rule removed.");
  });
}

/**
 * What a rule would do to a real opportunity, without activating it.
 *
 * The audit that specified this feature asked for "a dry-run evaluation
 * against a sample opportunity before allowing approval", and it is the single
 * most useful thing on the screen: a rule reads as obviously correct and fires
 * on nothing roughly as often as it reads wrong. A condition on
 * `company.industry` matches nothing at all on a deployment where nobody has
 * filled that column in, and no amount of reading the JSON reveals that.
 *
 * Runs against the org's most recently scored opportunities, through RLS,
 * evaluating the same `applyRules` the engine runs. Nothing is written.
 */
export async function previewRuleAction(
  org: string,
  input: RuleInput,
): Promise<ActionResult<{ matched: number; considered: number; examples: string[] }>> {
  const parsed = parseForm(scoringRuleSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const value = parsed.value;

  let expression: RuleExpression;
  try {
    expression = validateExpression(value.expression);
  } catch (e) {
    if (e instanceof InvalidRuleError) {
      return fail("That condition isn't one this rule language can evaluate.", {
        expression: e.message,
      });
    }
    throw e;
  }

  return mutate(org, "previewRule", async ({ db, orgId }) => {
    const { data, error } = await db
      .from("opportunities")
      .select(
        "id, priority, companies!inner(id, name, industry, country, region, " +
          "business_model, description, employee_count, tech_stack, canonical_domain)",
      )
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .order("last_scored_at", { ascending: false, nullsFirst: false })
      .limit(50);

    if (error) return fail(`That rule could not be tested: ${error.message}`);

    const rows = data ?? [];
    if (!rows.length) {
      return ok(
        { matched: 0, considered: 0, examples: [] },
        "There are no scored opportunities to test this against yet.",
      );
    }

    const rule = {
      id: "preview",
      name: value.name || "Preview",
      expression,
      effect: value.effect,
      weight: value.effect === "adjust" ? value.weight : null,
      floorPriority: (value.effect === "floor" ? value.floorPriority : null) as RulePriority | null,
      intent: null,
      rationale: null,
      basis: null,
      origin: "user" as const,
      isActive: true,
    };

    const examples: string[] = [];
    let matched = 0;

    /* Competitor relationships, read the way the scorer reads them — active
       competitors, evidence-backed signals — so a rule on them previews what
       the engine will actually do. */
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const companyIds = (rows as any[])
      .map((r) => (Array.isArray(r.companies) ? r.companies[0] : r.companies)?.id)
      .filter(Boolean);
    const relations = new Map<string, { uses: string[]; evaluating: string[]; former: string[] }>();
    if (companyIds.length) {
      const { data: signals } = await must(
        db
          .from("company_competitor_signals")
          .select("company_id, relationship, competitors!inner(name, status, deleted_at)")
          .eq("org_id", orgId)
          .in("company_id", companyIds)
          .in("relationship", ["uses", "evaluating", "former"])
          .not("evidence_id", "is", null),
        "which companies use a competitor",
      );
      for (const s of (signals ?? []) as any[]) {
        const c = Array.isArray(s.competitors) ? s.competitors[0] : s.competitors;
        if (!c || c.deleted_at || c.status !== "active") continue;
        const entry = relations.get(String(s.company_id)) ?? { uses: [], evaluating: [], former: [] };
        const list = entry[s.relationship as "uses" | "evaluating" | "former"];
        if (!list.includes(String(c.name))) list.push(String(c.name));
        relations.set(String(s.company_id), entry);
      }
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */

    /* eslint-disable @typescript-eslint/no-explicit-any --
       PostgREST types an embed as object-or-array depending on whether it can
       prove the relationship is to-one, and widens the whole row to a union
       with its error shape without a generated schema. Both are the notes in
       `packages/jobs/src/scope.ts` and `lib/data/icp.ts`; confined to this
       loop, which reads rows and writes nothing. */
    for (const row of rows as any[]) {
      const raw = row.companies;
      const company = (Array.isArray(raw) ? raw[0] : raw) ?? {};

      /* The evidence and signal fields are deliberately absent rather than
         faked. A preview that invented claims would report a match the engine
         will not make, and the honest consequence — a rule about evidence
         matching nothing here — is itself worth knowing before activating it.
         The copy on the screen says so. */
      const outcome = applyRules(
        [rule],
        {
          "company.name": company.name ?? null,
          "company.domain": company.canonical_domain ?? null,
          "company.industry": company.industry ?? null,
          "company.country": company.country ?? null,
          "company.region": company.region ?? null,
          "company.business_model": company.business_model ?? null,
          "company.description": company.description ?? null,
          "company.employee_count":
            company.employee_count === null || company.employee_count === undefined
              ? null
              : Number(company.employee_count),
          "company.tech_stack": Array.isArray(company.tech_stack)
            ? company.tech_stack.map(String)
            : [],
          "score.priority": String(row.priority ?? ""),
          "competitors.uses": relations.get(String(company.id))?.uses ?? [],
          "competitors.evaluating": relations.get(String(company.id))?.evaluating ?? [],
          "competitors.former": relations.get(String(company.id))?.former ?? [],
        },
        { score: 50, priority: (row.priority ?? "watch") as RulePriority },
      );

      if (outcome.trace.length) {
        matched++;
        if (examples.length < 5) examples.push(String(company.name ?? "A company"));
      }
    }
    /* eslint-enable @typescript-eslint/no-explicit-any */

    return ok(
      { matched, considered: rows.length, examples },
      matched === 0
        ? `This rule matches none of your ${rows.length} most recent opportunities. That may be right, or it may be a condition on a field nothing fills in.`
        : `Matches ${matched} of your ${rows.length} most recent opportunities.`,
    );
  });
}

/* ── Helpers ─────────────────────────────────────────────────────────────── */

/**
 * The ICP row, flattened the way the model is given it.
 *
 * A local copy of `mapIcp` from `lib/data/icp.ts` rather than an import,
 * because that one is private to a `server-only` loader that resolves its own
 * client and this needs to run on a row already in hand. Small, and the
 * duplication is a shape rather than logic — `IcpSummary` is what makes a
 * divergence a type error.
 */
/* eslint-disable-next-line @typescript-eslint/no-explicit-any --
   the nested select's type comes from a live project's schema; see icp.ts. */
function toSummary(row: any): IcpSummary {
  const criteria = (row.criteria ?? {}) as Record<string, unknown>;
  const negative = (row.negative_criteria ?? {}) as Record<string, unknown>;
  const product = Array.isArray(row.products) ? row.products[0] : row.products;

  const strings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

  return {
    sells: typeof product?.description === "string" ? product.description : "",
    segments: strings(criteria.segments),
    sizes: strings(criteria.sizes),
    regions: strings(criteria.regions),
    triggers: strings(criteria.triggers),
    exclusions: strings(negative.exclusions),
  };
}

/* ── The effect/argument pairing, in the screen's own words ──────────────── */

function checkPairing(
  effect: "adjust" | "veto" | "floor",
  weight: number | null,
  floorPriority: string | null,
): { message: string; fieldErrors: Record<string, string> } | null {
  if (effect === "adjust" && (weight === null || weight === 0)) {
    return {
      message: "An adjusting rule needs a weight.",
      fieldErrors: {
        weight:
          "How many points to add or subtract. Zero is a rule that does nothing while looking like it does something.",
      },
    };
  }
  if (effect === "floor" && !floorPriority) {
    return {
      message: "A floor rule needs a priority to floor to.",
      fieldErrors: { floorPriority: "The priority a matching company will not fall below." },
    };
  }
  return null;
}

/**
 * Put a rule under test (0082).
 *
 * The rule keeps applying to most companies and is held back from a random,
 * stable share of them, so whether its segment really converts differently is
 * measured rather than assumed. The verdict arrives on Learn → Experiments,
 * where an admin keeps or reverts it, and a rule the data says hurts is
 * switched off automatically unless the workspace turned that off.
 *
 * The same cap as an approved finding: at most `maxConcurrent` workspace
 * changes under test at once, because two rules acting on the same companies
 * at the same time cannot be told apart.
 */
export async function testRuleAction(org: string, id: string): Promise<ActionResult<undefined>> {
  const parsed = uuidSchema.safeParse(id);
  if (!parsed.success) return fail("That rule reference isn't valid.");

  return mutate(org, "testRule", async ({ db, orgId }) => {
    const userId = await currentUserId(db);
    const { data: row, error } = await db
      .from("scoring_rules")
      .select("id, name, expression, effect, weight, floor_priority, is_active")
      .eq("id", parsed.data)
      .eq("org_id", orgId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) return fail(`That rule could not be read: ${error.message}`);
    if (!row) return fail("That rule no longer exists.");
    try {
      validateExpression(row.expression);
    } catch {
      return fail("This rule can no longer be read, so it cannot be tested. Edit it first.");
    }

    const settings = await learningSettings(db, orgId);
    const open = await openExperiments(db, orgId);
    if (open === null) return fail("Testing rules needs a database update that has not been applied yet.");
    if (open >= settings.maxConcurrent) {
      return fail(
        `${open} changes are already under test, the most this workspace runs at once. ` +
          "Wait for one to finish, or raise the limit on What we’ve learned → Experiments.",
      );
    }

    const started = await startRuleTest(
      db,
      orgId,
      userId,
      {
        id: String(row.id),
        name: String(row.name ?? ""),
        effect: row.effect,
        weight: row.weight === null || row.weight === undefined ? null : Number(row.weight),
        floorPriority: row.floor_priority ?? null,
        expression: row.expression,
        isActive: Boolean(row.is_active),
      },
      settings,
    );
    if (!started.ok) return fail(started.error);

    await recordAudit(db, orgId, {
      action: "experiment.started",
      targetType: "scoring_rule",
      targetId: String(row.id),
      meta: { holdoutPct: settings.holdoutPct },
    });
    revalidatePath(`/${org}/settings/scoring`);
    revalidatePath(`/${org}/learn`);
    return ok(
      undefined,
      row.is_active
        ? `Testing. The rule now applies to ${100 - settings.holdoutPct}% of companies and is held back from the rest; the verdict appears on What we’ve learned → Experiments.`
        : "Testing starts when you turn the rule on. Until then it applies to nothing.",
    );
  });
}
