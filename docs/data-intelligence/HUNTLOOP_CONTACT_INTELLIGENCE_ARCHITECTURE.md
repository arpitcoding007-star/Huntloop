# Contact intelligence architecture

Status as of 2026-12-08. This describes code that exists on main locally.
Migration 0105 is tested on PGlite (`npm run verify:migrations`, 1163
checks) and was applied in production on 2026-12-08 (v0.14.0). The engine does not run there yet (no `CRON_SECRET`), so queued reveals and codes wait.

## 1. Pieces

```
Session (Next server action)            Engine (jobs, service role)
─────────────────────────────           ────────────────────────────
consent_set ──────────► consent_grants / consent_events
contact_address_add ──► contact_addresses
contact_address_request_code ──► contact_address_codes (requested)
                                          send-address-codes (in send_notifications)
                                            └─ contact_address_issue_code → email
contact_address_verify ◄── person types the code
reveal_work_email ────► contact_points (workspace / member_shared)
                     └► contact_reveals (pending) ──► schedule_reveals sweeper
                                                       └─ enrich_person
                                                            ├─ public site (flag)
                                                            ├─ licensed provider
                                                            ├─ verify
                                                            └─ settle reveal
```

Server actions never use the service-role client and never enqueue jobs.
They write tenant rows, and sweepers pick those up. That is the house rule
in [server-actions.md](../developer/server-actions.md), and this work follows it.

## 2. Tables (0105)

| Table | Holds | Who can read |
|---|---|---|
| `consent_purposes` | The purposes, their wording version, maximum scope and prerequisites | Everyone signed in |
| `consent_grants` | Current grant per purpose and person or company | The person; company admins |
| `consent_events` | Append-only history | The person; company admins |
| `contact_addresses` | A member's own addresses, classified, with ownership and affiliation | The person; company admins for company classes |
| `contact_address_codes` | Code requests and hashes | Service only |
| `contact_reveals` | Reveal requests and outcomes | The workspace |
| `kn_contributions` | Shared facts tied to a company grant | That company's admins |
| `contact_points` (extended) | `source_class`, `ownership_verified_at`, `evidence_url`, `evidence_quote`, `licence` | The workspace (unchanged) |

## 3. Functions

- **Guards**: `consent_person_allows(user, purpose, viewer_scope)`,
  `consent_org_allows`, `consent_connected` (do two people share a
  workspace?) and `consent_visible_to`.
- **The single writer**: `consent_set(purpose, granted, scope, fields,
  surface, org)`. It validates the purpose, scope, fields, role and
  prerequisites, writes the grant and the event, and runs the side effects:
  - `matchmaking` keeps `profiles.network_consent` in step;
  - narrowing or withdrawing `work_email_shareable` retracts `member_shared`
    copies;
  - `org_kn_contribution` contributes or expires the company's facts;
  - withdrawing `site_crawl_authorized` also withdraws `periodic_updates`.
- **Addresses**: `contact_address_add`, `_request_code`, `_issue_code`
  (service only), `_verify`, and `_remove` (optionally tombstoning the
  address; removing the last verified address withdraws sharing).
- **Discovery**: `network_profile_card`, `network_profile_preview`,
  `network_professionals(query, limit ≤ 25)` and `network_companies`. All of
  them read live grants.
- **Reveal**: `reveal_work_email(org, person)` and `my_reveal_counts()`.

## 4. Reveal Work Email, step by step

`reveal_work_email` (SQL, synchronous):

1. Checks membership and write rights. Refuses people who came from an
   Exchange introduction (those are the requester's to approach through the
   Exchange, not to mine).
2. `consume_rate_limit(org, 'reveal_work_email', 200, 1 day, per user)`.
3. Collects the company's role addresses from `kn_channels` as alternatives.
   It always returns them.
4. **Workspace**: a sendable address the workspace already holds → outcome
   `workspace`.
5. **Member**: a member whose normalised full name and verified address
   domain match, who grants `work_email_shareable` at a scope that reaches
   the requester, and whose address is neither tombstoned nor suppressed. The
   address is copied into the workspace as `member_shared` → outcome
   `member`.
6. Otherwise a `pending` reveal is written (one per person per day).

`enrich_person` (engine, asynchronous, started by the `schedule_reveals`
sweeper with the same idempotency key `enrich:<person>` that ranking uses, so
they never run twice):

7. **Public site** if `HUNTLOOP_REVEAL_PUBLIC_SITE=on`: reads up to three
   pages (about, contact) on the company's own domain and accepts an address
   only if it is at that domain and its local part fits the person's name.
   A weak fit (first name only, initials) needs both names printed nearby.
   Stored with `source_class 'public_site'`, the URL and the quote.
8. **Licensed** provider through the existing seam (budget, cache, ledger).
   Stored with `source_class 'licensed'` and `licence = provider`.
9. Verification. Tombstoned or suppressed candidates are dropped.
10. The reveal is settled as `public_site`, `licensed`, `not_found` or
    `limited`. Reveals still pending after 7 days are closed as `not_found`.

The person's page shows each address with where it came from ("Shared by
them on Huntloop", "Published on acme.com" with the link, "From Apollo").

## 5. Why isolation holds

- No SQL function that serves another workspace reads `people` or
  `contact_points`. Discovery reads only `profiles`, `contact_addresses` and
  grants, which are a member's own data about themselves.
- `kn_*` tables are service-only. The audit rule KN-WRITERS keeps writers to
  a fixed list.
- Licensed results carry `licence`. `mayEnterSharedRecord` returns false for
  every provider until its terms are reviewed, and no path copies licensed
  rows across workspaces.

## 6. Degrading before the migration

`hasConsentSchema` (web) and `migration_0105_applied` (jobs) probe for the
schema. Without it the Center shows a pending notice, the Reveal button is
hidden, matchmaking writes the old column, and the engine skips the new
sweepers. So the code is safe to ship ahead of the migration. It is still
meant to ship together with it, because `LATEST_MIGRATION` names 0105.

## 7. Tests

| Suite | What it covers |
|---|---|
| `packages/db/scripts/verify-migrations/consent-0105.ts` | Grants, scopes, prerequisites, withdrawal side effects, RLS, address rules, the code flow, discovery, every reveal outcome, suppression and tombstone handling |
| `packages/db/scripts/verify-pure.ts` | Classification, free mail, published-address matching |
| `packages/providers/scripts/verify-providers.ts` | Licence table and defaults |
| `packages/jobs/scripts/verify-jobs/*` | The sweeper list, the reveal path in `enrich_person` |
| `apps/web` vitest | Navigation registry and the rest of the app |
