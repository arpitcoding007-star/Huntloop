/**
 * Verification codes for the addresses people add to their own profile
 * (migration 0105, `contact_address_codes`).
 *
 * The person asks through `contact_address_request_code`, which only marks
 * the request: the session never sees the code. This, run inside
 * `send_notifications`, issues each pending code with the service role and
 * emails it to the address being proven, so owning the inbox is what proves
 * the address. Without email configured nothing is issued, and the request
 * waits.
 */
import { optional } from "@huntloop/db/read";
import { sendEmail } from "../email/resend.ts";
import { addressCodeEmail } from "../email/templates.ts";
import { OrgScope } from "../scope.ts";

const MAX_PER_TICK = 25;


export async function sendAddressCodes(): Promise<number> {
  const db = OrgScope.global();
  const { data, error } = await db
    .from("contact_address_codes")
    .select("address_id, contact_addresses!inner(user_id, value, kind, ownership_verified_at)")
    .is("code_hash", null)
    .gt("requested_at", new Date(Date.now() - 86_400_000).toISOString())
    .limit(MAX_PER_TICK);
  /* Before 0105 the table does not exist; that is not this sweep's failure. */
  if (error || !Array.isArray(data)) return 0;

  let sent = 0;
  for (const row of data) {
    const address = Array.isArray(row.contact_addresses) ? row.contact_addresses[0] : row.contact_addresses;
    if (!address || address.kind !== "email" || address.ownership_verified_at) continue;
    const { data: code } = await optional<any>(db.rpc("contact_address_issue_code", { p_user: address.user_id, p_address: row.address_id }), "issuing an address code");
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) continue;
    const email = addressCodeEmail({ code, address: String(address.value) });
    const result = await sendEmail({
      to: String(address.value),
      ...email,
      idempotencyKey: `address-code:${row.address_id}:${code}`,
      tags: { kind: "address_code" },
    });
    if (result.ok) sent++;
  }
  return sent;
}
