# Data consent and governance

Status as of 2026-12-08. The schema lives in
`packages/db/migrations/0105_consent_and_contribution.sql` and is **not
applied in production yet**. The TypeScript mirror is in
`packages/db/src/consent.ts`. The user's screen is Settings → Your data &
visibility (`/[org]/settings/visibility`).

## 1. Rules

1. **Using Huntloop is not consent to be found.** An account, a profile or a
   workspace on its own exposes nothing to anyone outside the person's own
   workspaces. Every exposure needs a purpose-specific grant.
2. **One grant per purpose**, each with its own scope (`private`,
   `connections`, `network`), its own fields and its own history. The
   purposes are independent: sharing a work email does not imply matchmaking,
   and matchmaking does not imply contributing to the Knowledge Network.
3. **Revocable at any time, effective immediately.** Every read of shared
   data checks the live grant, so a withdrawal leaves nothing to purge from
   an index. Withdrawing email sharing also soft-deletes the copies Huntloop
   had placed in other workspaces as `member_shared`.
4. **Third-party contacts stay private.** People a workspace imports, finds
   or types are never offered to another workspace. No purpose exists that
   could change this, because the person never consented.
5. **The backend enforces, not the screen.** Grants are written only through
   `consent_set` (security definer, validated), the tables are read-only to
   sessions under RLS, and the history is append-only.

## 2. Purposes

Seeded in `consent_purposes`. Each purpose has a maximum scope and, in some
cases, a prerequisite.

**About a person**

| Purpose | What it allows | Needs |
|---|---|---|
| `profile_discoverable` | Your professional card appears in member search | — |
| `work_email_shareable` | Your verified work address can be given to a workspace that reveals you | A verified work or business-designated address |
| `business_phone_shareable` | The same for a verified business phone | A verified work phone (phone verification is Blocked) |
| `matchmaking` | Huntloop may suggest you to relevant businesses (replaces the old `network_consent` switch, kept in sync) | — |
| `intro_requests` | Others may request an introduction to you | — |
| `kn_contribution` | Facts you publish about yourself may enter the shared record | — |
| `commercial_reuse` | Your shared details may be used in paid features | — |
| `marketing_email` | Product news by email | — |

**About a company** (admins only)

| Purpose | What it allows | Needs |
|---|---|---|
| `business_discoverable` | The company's card appears in company search | — |
| `org_contact_sharing` | The company's role addresses and phones may be shared | The workspace holds the company domain |
| `org_kn_contribution` | Company facts go to the shared Knowledge Network as owner-published | The domain is held |
| `site_crawl_authorized` | Huntloop may read the company's site to keep its record current | The domain is held |
| `periodic_updates` | Scheduled re-reads | `site_crawl_authorized` (withdrawn with it) |
| `external_sync` | Authorised sync from a connected source | — |
| `org_commercial_reuse` | Company details may be used in paid features | — |

A workspace **holds a domain** (`org_domain_held`) when one of its owners or
admins has a confirmed sign-in address at the company's primary domain.

The wording of these purposes has not had legal review (GDPR, India's DPDP
Act). That review is a founder action.

## 3. Address classification

Each address a person adds is classified (`contact_addresses.class`):

| Class | Meaning | Rule |
|---|---|---|
| `work` | An address at an employer's domain | Free-mail domains are refused here, with a hint to use business-designated |
| `business_designated` | A free-mail address the person uses for business | Allowed, labelled as such |
| `personal` | A personal address | **Never shared**, whatever the grants |
| `company_email` | A company role address (sales@) | Admins only |
| `work_phone`, `company_phone` | Business numbers | Company classes admin-only |
| `personal_phone` | A personal number | **Never shared** |

The sign-in address is classified as well. Its ownership counts as verified
by the sign-in itself, and it gets affiliation if its domain matches the
company's. A person may hold at most 10 addresses.

## 4. Verification

- **Ownership** of an address: confirmed by signing in with it, or by a
  six-digit code. A session can only *request* a code (5 a day). The engine
  issues the code (service role), stores its hash and emails it. The person
  types it back (`contact_address_verify`) and has a limited number of
  attempts before it expires. The session never sees a code, so a bug in the
  app cannot leak one.
- **Affiliation** (does this person work at this company?): the address's
  domain matches the company's domain.
- **Phones**: no verification until an SMS provider is chosen (Blocked).
  A phone cannot be shared until it is verified, so phone sharing is
  effectively off.

## 5. Records

- `consent_grants`: the current state, one row per purpose and subject.
  Checks keep it consistent (exactly one subject; `granted` exactly when
  granted and not withdrawn).
- `consent_events`: append-only history. Each event records who, what,
  the scope, the fields, the surface it came from (onboarding, profile,
  visibility center, contact upload, company registration, integration) and
  the version of the purpose's wording.
- `contact_reveals`: every Reveal request, with its outcome and source.
- `kn_contributions`: which shared facts came from which company's grant, so
  they can be withdrawn together.
- The audit log records company-level grant changes and company addresses.

## 6. The Privacy, Data & Visibility Center

`/[org]/settings/visibility`. All of it works today against a database with
0105 applied. Without 0105 the page says the update is pending.

| Section | What it does | State |
|---|---|---|
| Preview | Shows exactly what a stranger, a connection and a workspace that reveals you would see (`network_profile_preview`) | Done |
| Permissions | One row per purpose: on/off, scope and fields | Done |
| Addresses | Add, classify, send code, confirm, remove, or remove and never surface again (tombstone) | Done; phones cannot be verified |
| Company | Company purposes and addresses, admins only | Done |
| History | The consent events, newest first | Done |
| Your data | Download everything as JSON (`/settings/visibility/export`), and links to correct the profile, disconnect integrations and delete data | Done; deletion reuses the existing Data & privacy page |
| Onboarding card | Being found, matchmaking, introductions and product news, met on the second onboarding screen | Done |
| Contact-upload notice | Telling the uploader their list stays private | Done (`/imports`) |

## 7. Open governance questions (founder)

1. Legal review of the purpose wording and of the lawful basis per purpose.
2. `organizations.is_discoverable` defaults to true (since 0027, used so that
   colleagues can find and join their company's workspace). It is separate
   from `business_discoverable`, which defaults to off, but the two names are
   easy to confuse. Decide whether to keep the default.
3. Retention of `contact_reveals` and `consent_events` (they are kept
   indefinitely today, which suits evidence but should be stated).
