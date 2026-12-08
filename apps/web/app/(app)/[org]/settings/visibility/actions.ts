"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ADDRESS_CLASSES, CONSENT_SCOPES, ORG_PURPOSES, PERSON_PURPOSES, addressKind } from "@huntloop/db/consent";
import { fail, mutate, ok, type ActionResult } from "../../../../../lib/data/org";
import { parseForm } from "../../../../../lib/validation";
import { hasConsentSchema } from "../../../../../lib/data/consent";
import { recordAudit } from "../../../../../lib/data/audit";

/**
 * The Privacy, Data & Visibility Center's writes (migration 0105).
 *
 * Every rule is enforced in SQL by the function each action calls
 * (`consent_set`, `contact_address_*`): the audience a purpose allows, the
 * fields it may disclose, the prerequisites, who may set a company purpose,
 * and what a withdrawal removes. These actions validate the shape, call the
 * function as the signed-in person, and turn its refusal into plain words.
 *
 * A person's own choices are open to every member, viewers included (the
 * choice is about themselves). Company choices need an admin, checked here
 * and again by `consent_set`.
 */
const OWN = { minRole: "viewer" as const };
const ADMIN = { minRole: "admin" as const };

const NOT_YET = "These settings switch on once the latest database update is applied.";

/** consent_set and contact_address_* raise with a hint the screen can explain. */
function explain(error: { message: string; hint?: string | null; code?: string }): string {
  switch (error.hint) {
    case "needs_verified_work_email":
      return "Add a work email below and confirm it first. Only a confirmed address can be shared.";
    case "needs_work_phone":
      return "Add a work phone below first. A personal phone is never shared.";
    case "needs_held_domain":
      return "An owner or admin needs to sign in with an address at the company's domain before Huntloop accepts the company's own information.";
    case "needs_site_crawl_authorized":
      return "Allow Huntloop to read the company website first.";
    case "use_business_designated":
      return "That is a free email address, so it cannot be a work address. Add it as a personal address you use for business instead.";
    case "code_limit":
      return "Five codes a day at most for one address. Try again tomorrow.";
  }
  if (error.code === "23505") return "That address is already on your profile.";
  if (error.code === "42501") return "You cannot change this.";
  return "That could not be saved. Try again, and if it keeps failing, contact support.";
}

const consentSchema = z.object({
  purpose: z.enum([...PERSON_PURPOSES, ...ORG_PURPOSES]),
  granted: z.boolean(),
  scope: z.enum(CONSENT_SCOPES).nullable().optional(),
  fields: z.array(z.string().max(40)).max(12).nullable().optional(),
});

export async function setConsentAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(consentSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const v = parsed.value;
  const forCompany = (ORG_PURPOSES as readonly string[]).includes(v.purpose);
  return mutate(
    org,
    "setConsent",
    async ({ db, orgId }) => {
      if (!(await hasConsentSchema(db))) return fail(NOT_YET);
      const { error } = await db.rpc("consent_set", {
        p_purpose: v.purpose,
        p_granted: v.granted,
        p_scope: v.granted ? (v.scope ?? null) : null,
        p_fields: v.granted && v.fields?.length ? v.fields : null,
        p_surface: forCompany ? "company" : "settings",
        p_org: forCompany ? orgId : null,
      });
      if (error) return fail(explain(error));
      /* A company permission is an administrative change: it goes in the activity log too. */
      if (forCompany) {
        await recordAudit(db, orgId, {
          action: "organization.updated",
          targetType: "consent",
          meta: { permission: v.purpose, granted: v.granted, scope: v.granted ? (v.scope ?? null) : null },
        });
      }
      revalidatePath(`/${org}/settings/visibility`);
      return ok(undefined, v.granted ? "Saved. You can change this at any time." : "Turned off. It stops applying now.");
    },
    forCompany ? ADMIN : OWN,
  );
}

const addressSchema = z.object({
  value: z.string().trim().min(5, "Enter an address or number.").max(320),
  cls: z.enum(ADDRESS_CLASSES),
  linkToWorkspace: z.boolean(),
});

export async function addAddressAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(addressSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  const v = parsed.value;
  const company = v.cls === "company_email" || v.cls === "company_phone";
  return mutate(
    org,
    "addAddress",
    async ({ db, orgId }) => {
      if (!(await hasConsentSchema(db))) return fail(NOT_YET);
      const { data, error } = await db.rpc("contact_address_add", {
        p_kind: addressKind(v.cls),
        p_value: v.value,
        p_class: v.cls,
        p_org: v.linkToWorkspace || company ? orgId : null,
      });
      if (error) return fail(explain(error));
      const row = (Array.isArray(data) ? data[0] : data) as { ownership_verified_at?: string | null } | null;
      if (company) await recordAudit(db, orgId, { action: "organization.updated", targetType: "company_address", meta: { kind: addressKind(v.cls) } });
      revalidatePath(`/${org}/settings/visibility`);
      if (addressKind(v.cls) === "phone") return ok(undefined, "Phone added. Huntloop cannot confirm phone numbers yet, so it is shown as not verified.");
      return ok(undefined, row?.ownership_verified_at ? "Added and confirmed: it is the address you sign in with." : "Added. Send yourself a code to confirm it.");
    },
    company ? ADMIN : OWN,
  );
}

const addressIdSchema = z.object({ addressId: z.string().uuid() });

export async function requestCodeAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(addressIdSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "requestAddressCode",
    async ({ db }) => {
      if (!(await hasConsentSchema(db))) return fail(NOT_YET);
      const { data, error } = await db.rpc("contact_address_request_code", { p_address: parsed.value.addressId });
      if (error) return fail(explain(error));
      if (data !== true) return fail("That address is already confirmed, or it is not yours.");
      return ok(undefined, "A code is on its way to that address. It can take a minute or two, and it works for 30 minutes.");
    },
    OWN,
  );
}

const codeSchema = z.object({ addressId: z.string().uuid(), code: z.string().trim().regex(/^\d{6}$/, "The code is six digits.") });

export async function verifyCodeAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(codeSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "verifyAddressCode",
    async ({ db }) => {
      if (!(await hasConsentSchema(db))) return fail(NOT_YET);
      const { data, error } = await db.rpc("contact_address_verify", { p_address: parsed.value.addressId, p_code: parsed.value.code });
      if (error) return fail(explain(error));
      if (data !== true) return fail("That code is wrong or has expired. Send a new one and try again.");
      revalidatePath(`/${org}/settings/visibility`);
      return ok(undefined, "Address confirmed.");
    },
    OWN,
  );
}

const removeSchema = z.object({ addressId: z.string().uuid(), suppress: z.boolean() });

export async function removeAddressAction(org: string, input: unknown): Promise<ActionResult<undefined>> {
  const parsed = parseForm(removeSchema, input);
  if (!parsed.ok) return fail(parsed.error, parsed.fieldErrors);
  return mutate(
    org,
    "removeAddress",
    async ({ db }) => {
      if (!(await hasConsentSchema(db))) return fail(NOT_YET);
      const { data, error } = await db.rpc("contact_address_remove", { p_address: parsed.value.addressId, p_suppress: parsed.value.suppress });
      if (error) return fail(explain(error));
      if (data !== true) return fail("That address is not on your profile.");
      revalidatePath(`/${org}/settings/visibility`);
      return ok(
        undefined,
        parsed.value.suppress
          ? "Removed. Huntloop will not surface this address again, from any source."
          : "Removed. Copies other workspaces received from your profile are removed too.",
      );
    },
    OWN,
  );
}
