# Data intelligence: implementation ledger

Status as of 2026-12-08. Migration 0105 was applied in production on
2026-12-08 (v0.14.0); the engine does not run there yet. Status words:

- **Done**: built, and tests for it pass.
- **Partial**: built, missing the named piece.
- **Proposed**: designed, not built.
- **Blocked**: waiting on the founder.
- **Unverified**: built, never run against production.

Everything that depends on the engine is also **Unverified** until the engine runs in production.

## Consent and contribution engine

| Item | Status | Evidence |
|---|---|---|
| 15 purposes, versioned, with a maximum scope and prerequisites | Done | 0105; consent-0105.ts |
| Grants and append-only events, written only by `consent_set` | Done | consent-0105.ts (RLS: sessions affect 0 rows) |
| Side effects of withdrawal (retract shared emails, expire company facts, cascade crawl) | Done | consent-0105.ts |
| `matchmaking` replaces `network_consent`, kept in sync, backfilled | Done | 0105; profile-actions.ts |
| Address classification (7 classes), free-mail rule, personal classes never shared | Done | 0105; consent.ts; verify-pure |
| Email ownership by sign-in or code (request, issue by engine, verify) | Done in code | consent-0105.ts; send-address-codes.ts. Emails need `RESEND_API_KEY` |
| Affiliation by domain | Done | 0105 |
| Phone verification | Blocked | No SMS provider chosen |
| Discovery functions (card, preview, professionals, companies) | Done | consent-0105.ts |
| Professional search screen | Done (read-only; no action from a card yet) | `/contacts/network` |
| Privacy, Data & Visibility Center | Done | `/settings/visibility` |
| JSON export of a person's data | Done | `/settings/visibility/export` |
| Onboarding consent card | Done | `/welcome/objectives`, `ConsentCard.tsx`; surface `onboarding` |
| Notice on the import screen that uploads stay private | Done | `/imports` |
| Legal review of purpose wording | Blocked | Founder |

## Universal data intelligence engine

| Item | Status | Evidence |
|---|---|---|
| Reveal Work Email: workspace → member → public site → licensed → verify → reuse rules | Done in code | reveal_work_email; enrich-person.ts; schedule-reveals.ts |
| Rate limit 200 per user per day; refusal for Exchange contacts | Done | consent-0105.ts |
| Role-address alternatives from the shared record | Done | consent-0105.ts |
| Provenance on each address (source, evidence, licence) on the person's page | Done | people.ts; contacts/[id]/page.tsx |
| Public-site step | Blocked (built, behind `HUNTLOOP_REVEAL_PUBLIC_SITE`, off) | F-5 |
| Licence table with strictest defaults | Done | licence.ts; verify-providers |
| Licence review per provider | Blocked | Founder |
| Scheduled re-crawl with change detection for companies that authorise it | Done in code; off with `HUNTLOOP_KN_INGEST` | `schedule_site_refresh` (daily sweep, weekly per company) → `kn_ingest` |
| Bounces and replies folded into address confidence | Done (tenant-only) | Bounce → undeliverable + suppressed (existing); reply → deliverable (`statusAfterReply`, sync-mailbox) |
| Public registries as a source | Proposed | Licence unconfirmed |
| Bulk licensed datasets | Not proposed | Founder decision, no purchase made |

## Checks run on 2026-12-08

| Check | Result |
|---|---|
| `verify:migrations` (PGlite) | 1163 / 1163 |
| `verify:pure` | 202 / 202 |
| providers | 169 / 169 |
| jobs | 888 / 888 and 97 / 97 |
| web vitest | 739 / 739 |
| typecheck, lint | clean |
| `audit:site` | clean apart from the existing LEGAL-01 warning |
| build + live e2e | build clean; live e2e 39 / 39 |

## Founder decisions

1. ~~Approve pushing migration 0105~~ Done: applied in production 2026-12-08 (v0.14.0).
2. F-5: the people-data posture, and whether to turn on
   `HUNTLOOP_REVEAL_PUBLIC_SITE`.
3. Read the Apollo, Hunter and ZeroBounce contracts and record the results in
   `licence.ts`.
4. Choose an SMS provider for phone verification.
5. Legal review of the purposes (GDPR, DPDP).
6. Keep or change `organizations.is_discoverable` defaulting to true.
7. Set `RESEND_API_KEY` and `EMAIL_FROM`, so verification codes can be sent.
8. Start the engine (`CRON_SECRET`, tick). Without it, reveals and codes stay
   pending.
9. The repository is public. Decide whether data-strategy documents should
   live in it.
