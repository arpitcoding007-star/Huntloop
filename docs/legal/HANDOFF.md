# Handoff: finishing Huntloop's legal and compliance work

> Written 6 December 2026 for the next Claude session. Self-contained: read this, then `docs/legal/compliance-register.md`.

## Where things stand

> **Checked 6 Dec 2026:** none of the 15 answers below has been supplied;
> `legalIsComplete()` is still false and the pages are still gated.

The legal set is **built and pushed to `main`** (commit `d70d7b8`). What is left
is **facts and decisions only the owner (or a lawyer) can give**. Nothing can be
completed by writing more code until those answers exist.

**Do not invent any of them.** No company name, address, email, jurisdiction,
lawful basis or contract term may be guessed. If the owner gives a value in
chat, in their own words, put it in `apps/web/lib/legal.ts`. If not, ask.

### Already done (do not redo)

- Nine legal pages, all generated from `apps/web/lib/legal.ts`:
  `/privacy`, `/terms`, `/acceptable-use`, `/legal` (index), `/legal/dpa`,
  `/legal/subprocessors`, `/legal/cookies`, `/legal/ai`, `/legal/security`,
  `/legal/data-requests`.
- They stay **noindex, disallowed in robots.txt and unlinked** from the footer
  and sign-up form until every value below is filled. Then they publish with
  no other change.
- Sub-processor list now includes Resend and Cloudflare Turnstile; cookie list
  has all seven cookies plus browser storage.
- Operator tool for data requests: `npm run data-request -w @huntloop/db`
  (find / export / suppress / erase; writes need `--confirm`). Tested in
  `packages/db/scripts/verify-migrations/data-request.ts`.
- Docs in `docs/legal/`: compliance register, laws by market (with sources),
  record of processing, draft legitimate-interests assessment, data-request
  runbook, incident-response runbook, compliance loop.
- Audit checks in `scripts/audit.mjs`: LEGAL-01, -02, -03, LEGAL-PAGES,
  LEGAL-PROC, LEGAL-COOKIES, LEGAL-FRESH.
- `/compliance-audit` command (`.claude/commands/compliance-audit.md`) for the
  quarterly review.

### Searched and not found

All Claude sessions in this app were searched on 6 December 2026 for the
company facts. **None has them.** Earlier sessions only asked for them. A
Seefluence/JOOUZ session mentions UK companies; those are research about a
different business and are **not** Huntloop's details.

## What to ask the owner: 15 values

Fill each in `apps/web/lib/legal.ts`. When all are filled, `legalIsComplete()`
turns true.

### A. Company facts (`IDENTITY`)

| # | Field | Question for the owner |
|---|---|---|
| 1 | `entityName` | What is the registered legal name of the company that runs Huntloop? (If none exists yet, it must be registered first.) |
| 2 | `registeredAddress` | Its registered office address, exactly as on the register? |
| 3 | `registrationNumber` | Its company/registration number? (Optional; skip if the country issues none.) |
| 4 | `jurisdiction` | Which country or state's law governs the Terms, and where are disputes heard? |
| 5 | `privacyContactEmail` | A monitored email for privacy requests (e.g. a privacy@ mailbox)? |
| 6 | `contactEmail` | General contact email (footer, Terms, security reports, security.txt)? |
| 7 | `art27Required` | Is the company established in the EU/UK? If not and it targets people there, it needs an EU/UK representative (`euRepresentative`). Yes / no / who? |
| 8 | `prospectLawfulBasis` | Legal basis for holding prospect data. Normally "legitimate interests", but only after the assessment in `docs/legal/legitimate-interests-assessment.md` is completed and signed. |

### B. Decisions for the owner with a lawyer (`DECISIONS`)

| # | Field | Question | Common starting point (not a default to fill in) |
|---|---|---|---|
| 9 | `targetMarkets` | Which countries is Huntloop sold in / whose residents' data will it hold? | — |
| 10 | `liabilityCap` | Liability cap and exclusions in the Terms and DPA? | Fees paid in the last 12 months |
| 11 | `transferMechanism` | How does EU/UK data lawfully reach Australia (hosting) and US vendors? | EU SCCs Module 2 and 3 + UK Addendum |
| 12 | `breachNoticeToCustomers` | How fast are customers told of a breach? | 24–48 hours |
| 13 | `subprocessorNotice` | Notice before adding a new sub-processor, and how customers object? | 30 days by email |
| 14 | `aiDraftDisclosure` | Must recipients be told an email was drafted with AI? | Not legally required as of Dec 2026; a policy choice |
| 15 | `deletedWorkspaceRetention` | How many days are deleted workspaces kept before removal? | 30 days (the code's minimum) |
| 16 | `safeHarbour` | Approved wording promising not to pursue good-faith security researchers? | disclose.io core terms |

(Items 3 and the EU representative name are optional; the other 15 are required.)

### C. Owner checks outside the code

- **Production setting:** is `WORKSPACE_PURGE_DAYS` set in Vercel? If not, deleted
  workspaces are never removed. It must match answer 15.
- **Signed data agreements** with every vendor on `/legal/subprocessors`.
- **Lawyer review** of: the legitimate-interests assessment (and whether a DPIA
  is needed), supplier terms (Apollo, Hunter, ZeroBounce), country cold-email
  rules (Germany, Canada, UK sole traders), India's DPDP Act if Indian
  residents are in scope (core duties from 13 May 2027), Australian Privacy Act
  coverage, the Exchange feature (Huntloop is likely a controller there) before
  `HUNTLOOP_EXCHANGE` is turned on, and billing terms before any payment ships.
- **Name the incident roles** in `docs/legal/incident-response.md`.

## How to finish once answers arrive

1. Put each value in `apps/web/lib/legal.ts` (`IDENTITY` / `DECISIONS`).
2. If `deletedWorkspaceRetention` is set, make sure `WORKSPACE_PURGE_DAYS` matches.
3. Update the `updated="..."` date on each page in `apps/web/app/(marketing)/`.
4. Update `docs/legal/compliance-register.md` (close items, add a log line).
5. Add a CHANGELOG `[Unreleased]` entry, run `node scripts/changelog-data.mjs`.
6. Verify: `npm run typecheck`, `npm run lint`, `npm run audit:site`
   (LEGAL-01 should turn ok), `npm run test`, and open the pages in the preview.
7. Commit on `main` and push (repo rules: `git pull --rebase` first; push with
   `-c credential.helper= -c credential.helper='!gh auth git-credential'`).
   Have a lawyer read the rendered pages before that commit, because it
   publishes them.

## Repo rules to keep

- Work directly on `main`; no branches or PRs.
- A commit that adds a database migration needs the owner's explicit go-ahead
  before pushing.
- Another session may have uncommitted or staged work in the same folder:
  commit only your own files.
- The audit `DS-03` failure noted here earlier (z-index in `Dock.tsx` and
  `Sidebar.tsx`) was fixed on 6 Dec 2026; `npm run audit:site` has no failing
  check, and LEGAL-01 is the expected warning until the answers arrive.
