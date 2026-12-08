# Huntloop data intelligence: master plan

Status as of 2026-12-08. This is the plan for how Huntloop gathers, verifies,
shares and stops sharing business contact data. The companion documents are:

- [Consent and governance](HUNTLOOP_DATA_CONSENT_AND_GOVERNANCE.md): purposes, scopes, verification and the Privacy, Data & Visibility Center.
- [Contact intelligence architecture](HUNTLOOP_CONTACT_INTELLIGENCE_ARCHITECTURE.md): tables, functions, the Reveal Work Email flow and how enforcement works.
- [Data source and provider matrix](HUNTLOOP_DATA_SOURCE_AND_PROVIDER_MATRIX.md): each source, what it may be used for, and what is still unreviewed.
- [Implementation ledger](HUNTLOOP_DATA_INTELLIGENCE_IMPLEMENTATION_LEDGER.md): what exists, what is partial, what is blocked, and what needs the founder.

Status words are used strictly here. **Done** means built and covered by tests
that pass. **Partial** means built but missing a named piece. **Proposed**
means designed but not built. **Blocked** means waiting on an owner decision.
**Unverified** means built but never run against production. Migration 0105 was
applied in production on 2026-12-08 (v0.14.0), but the engine does not run there yet, so queued work waits.

## 1. What Huntloop already had (before 0105)

| System | State | Where |
|---|---|---|
| Knowledge Network (shared company record: kn_entities, kn_facts, kn_channels, tombstones, `kn_search`) | Done (schema through 0104 in prod). Off by flag in prod. | `packages/db/migrations/00xx_kn_*`, [knowledge-network.md](../developer/knowledge-network.md) |
| Provider seam (Apollo match, Hunter find, ZeroBounce verify, with budgets, cache and ledger) | Done. No production keys set. | `packages/providers` |
| `enrich_person` job (licensed lookup, verify, store per workspace) | Done. Unverified in prod (the engine is not ticking). | `packages/jobs/src/handlers/enrich-person.ts` |
| Site reader (Firecrawl / Exa / plain fetch, with a site cache) | Done. Owner sets keys. | `packages/providers` web render |
| Suppressions, `can_contact`, the audit log | Done | 00xx migrations |
| Professional profile with a single `network_consent` switch | Done, coarse | `profiles.network_consent` |
| Company self-removal from the shared record (`/remove`, KN-10) | Done | v0.13.0 |
| Granular consent, classification of addresses, verification of address ownership, member-to-member discovery, Reveal Work Email | **Missing** | Added by 0105 (below) |

## 2. The principle

Huntloop holds three kinds of contact data, and they never mix by accident.

1. **Workspace data**: people a customer imported, found or typed. It
   belongs to that workspace and stays there. No function that serves another
   workspace reads it. This is enforced by the structure (RLS plus the absence
   of any cross-tenant read path), not by a flag.
2. **Contributed data**: what a Huntloop member or company chose to share
   about **themselves**, for a named purpose, at a named scope (private,
   connections, network). It is read live from the consent grant at the
   moment of use. Withdrawing a grant takes effect immediately, so there is no
   index to purge.
3. **Licensed data**: what a paid provider returned. It stays with the
   workspace that paid for it until the licence review clears shared reuse
   (all providers are `reviewed:false` today).

Public facts that Huntloop reads from company websites (role addresses,
published work addresses) go to the shared record only with their evidence
URL and quote, and only from the company's own domain.

Huntloop never reads private email or chat content to build the record.
Connected mailboxes are used to send and to sync replies to Huntloop's own
threads, nothing else. That is unchanged and is not touched by this work.

## 3. The four ingestion paths

| # | Path | State |
|---|---|---|
| 1 | **Contributor network**: members and companies share their own business details for named purposes. | Done in code (0105). Unverified in prod. No onboarding card yet (Partial). |
| 2 | **Independent crawl** of company sites with change detection. | Partial. Reads a company site on demand for Reveal (`HUNTLOOP_REVEAL_PUBLIC_SITE`, off). Companies that grant `site_crawl_authorized` + `periodic_updates` are re-read weekly by `schedule_site_refresh` through `kn_ingest` (Done in code, off with `HUNTLOOP_KN_INGEST`). The existing research jobs already read sites for company facts. |
| 3 | **Licensed providers on demand**, under explicit licence terms. | Done (seam plus licence table). Every licence is marked unreviewed, so licensed results never leave the workspace that paid. Keys are not set. |
| 4 | **Verification and engagement signals**: SMTP verification, bounces, replies, owner verification codes. | Partial. Email verify (ZeroBounce) and ownership codes are built. A bounce marks an address undeliverable and suppresses it; a reply marks it deliverable (tenant-only, Done). Phone verification is Blocked (no SMS provider). |

## 4. Reveal Work Email

The order, as built in `reveal_work_email` plus `enrich_person`:

1. The workspace's own records (free, instant).
2. A Huntloop member who shares a verified work address at a scope that
   reaches this workspace (free, instant, written into the workspace as
   `member_shared`).
3. The company's own website, if `HUNTLOOP_REVEAL_PUBLIC_SITE=on` (off pending
   founder decision F-5).
4. A licensed provider, inside the workspace's budget.
5. Verification of whatever was found.
6. Reuse rules: member data follows the live grant, licensed data stays
   tenant-only, and public-site data carries its evidence.

The company's role addresses (sales@, press@) from the shared record are
always offered as alternatives. A reveal is refused for people who came from
an Exchange introduction. It is rate-limited to 200 per user per day, and it
never surfaces a suppressed or tombstoned address.

## 5. Build order from here

1. ~~Apply 0105 in production~~ Done 2026-12-08 (v0.14.0).
2. Start the engine in production (`CRON_SECRET`, tick). Without it, pending
   reveals and verification codes are never processed.
3. ~~Consent card in onboarding~~ Done (second onboarding screen).
4. ~~Professional search screen~~ Done (Contacts → Find professionals,
   read-only). Next: act from a card (request an introduction, add to a list).
5. Licence review per provider, then decide whether any licensed field may
   enter the shared record.
6. ~~Scheduled re-crawl for companies that authorised it~~ Done in code
   (`schedule_site_refresh`); runs once `HUNTLOOP_KN_INGEST` is on.
7. ~~Fold bounces and replies into address confidence~~ Done, per workspace.
8. SMS provider, then phone verification.

## 6. What this plan will not do

- No bulk dataset purchase, no new paid integration and no production
  migration without the founder.
- No scraping of profiles on social networks, and no reading of anyone's
  inbox to harvest addresses.
- No sharing of a third party's details because a workspace uploaded them.
  Uploads stay private, always.
- No placeholder is called done in the ledger.
