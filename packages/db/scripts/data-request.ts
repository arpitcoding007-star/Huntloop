/**
 * The operator's side of a data request from someone who is not a user.
 *
 *   DATABASE_URL=postgres://… npm run data-request -w @huntloop/db -- find     --email person@example.com
 *   DATABASE_URL=postgres://… npm run data-request -w @huntloop/db -- export   --email person@example.com --org <uuid>
 *   DATABASE_URL=postgres://… npm run data-request -w @huntloop/db -- suppress --email person@example.com --org <uuid> --confirm
 *   DATABASE_URL=postgres://… npm run data-request -w @huntloop/db -- erase    --email person@example.com --org <uuid> --confirm
 *
 * The runbook, including when each step is ours to take and when it is the
 * customer's, is docs/legal/data-requests.md. In short: Huntloop is the
 * processor, so `find` tells us which customers to pass a request to, and
 * `suppress` (stopping contact) is the one action we take ourselves without
 * waiting. `export` and `erase` exist for when a customer instructs us to act
 * for them, or cannot act themselves.
 *
 * ── Why it is built like this ────────────────────────────────────────────
 *
 * It calls the same database functions the product's own controls call —
 * export_contact() and erase_contact(), granted to the service role only —
 * so a request handled here and one handled in Settings do exactly the same
 * thing, including keeping the hashed suppression that stops an erased
 * person being contacted again.
 *
 * `find` runs in a read-only transaction. Writes require --confirm, so a
 * mistyped command cannot erase anything. The address and workspace id are
 * passed as psql variables and quoted by psql (`:'email'`), never spliced
 * into the SQL text, and are validated first.
 *
 * Runs `psql`, like migrate.ts and restore-check.ts, rather than adding a
 * driver.
 */
import { execFileSync } from "node:child_process";

type Command = "find" | "export" | "suppress" | "erase";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function fail(message: string): never {
  console.error(`data-request: ${message}`);
  process.exit(1);
}

function psql(url: string, sql: string, vars: Record<string, string>): string {
  const flags = Object.entries(vars).flatMap(([k, v]) => ["-v", `${k}=${v}`]);
  return execFileSync("psql", [url, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", ...flags, "-f", "-"], {
    input: sql,
    encoding: "utf8",
  }).trim();
}

/** Every workspace that holds the address, how, and who to tell. */
export const FIND_SQL = `
begin transaction read only;
with e as (select lower(trim(:'email')) as v),
hits as (
  select cp.org_id, 'contact' as how from public.contact_points cp, e
   where cp.kind = 'email' and lower(cp.value) = e.v
  union
  select m.org_id, 'message' from public.messages m, e
   where lower(m.to_email) = e.v or lower(m.from_email) = e.v
  union
  select s.org_id, 'suppressed' from public.suppressions s, e
   where s.kind = 'email' and (s.value = e.v or s.value_hash = encode(sha256(e.v::bytea), 'hex'))
)
select json_build_object(
  'org_id', o.id,
  'workspace', o.name,
  'slug', o.slug,
  'deleted', o.deleted_at is not null,
  'found_in', (select json_agg(distinct h2.how) from hits h2 where h2.org_id = o.id),
  'admins', (select json_agg(u.email order by u.email) from public.memberships mb
               join auth.users u on u.id = mb.user_id
              where mb.org_id = o.id and mb.deleted_at is null and mb.role in ('owner', 'admin'))
)
from public.organizations o
where o.id in (select org_id from hits)
order by o.name;
commit;
`;

const EXPORT_SQL = `select public.export_contact(:'org'::uuid, :'email');`;

const SUPPRESS_SQL = `
insert into public.suppressions (org_id, kind, value, reason, source)
values (:'org'::uuid, 'email', lower(trim(:'email')), 'Data request: no further contact', 'gdpr')
on conflict (org_id, kind, value) do nothing;
insert into public.audit_logs (org_id, actor_id, action, target_type, target_id, meta)
values (:'org'::uuid, null, 'contact.suppressed', 'contact', null,
        jsonb_build_object('source', 'data-request', 'hash', encode(sha256(lower(trim(:'email'))::bytea), 'hex')));
select 'suppressed';
`;

const ERASE_SQL = `select public.erase_contact(:'org'::uuid, :'email', null);`;

function main() {
  const command = process.argv[2] as Command | undefined;
  if (!command || !["find", "export", "suppress", "erase"].includes(command)) {
    fail("usage: data-request <find|export|suppress|erase> --email <address> [--org <uuid>] [--confirm]");
  }

  const url = process.env.DATABASE_URL;
  if (!url) fail("DATABASE_URL is not set.");

  const email = arg("email");
  if (!email || !EMAIL.test(email)) fail("--email must be one email address.");

  if (command === "find") {
    const out = psql(url, FIND_SQL, { email });
    const rows = out ? out.split("\n").map((l) => JSON.parse(l)) : [];
    console.log(JSON.stringify({ email: email.toLowerCase(), workspaces: rows }, null, 2));
    if (!rows.length) console.error("No workspace holds this address.");
    return;
  }

  const org = arg("org");
  if (!org || !UUID.test(org)) fail("--org must be a workspace id (run `find` first).");

  if (command === "export") {
    console.log(psql(url, EXPORT_SQL, { email, org }));
    return;
  }

  if (!process.argv.includes("--confirm")) {
    fail(`${command} changes data. Re-run with --confirm once the request is verified and logged.`);
  }

  console.log(psql(url, command === "erase" ? ERASE_SQL : SUPPRESS_SQL, { email, org }));
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("data-request.ts")) {
  main();
}
