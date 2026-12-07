# The professional profile

What Huntloop asks about a person and their company, when it asks, which
answers are required, and what each answer is for. Built 8 December 2026;
schema in migration `0102`, vocabulary in
`apps/web/lib/onboarding/profile-taxonomy.ts`.

## Why it changed

Onboarding asked one question, "What do you do?", with seven sales roles.
Recruiters, buyers, partnership leads, engineers evaluating vendors, investors
and students had no true answer, so the answer they picked was wrong data, and
wrong data is worse than none for matching.

## Principles

1. **Ask for one thing, derive the rest.** A job title says department and
   seniority. Code reads them from the title with keyword rules. There is no
   model call, so this costs nothing per sign-up. The person sees what was
   derived and corrects it.
2. **Nothing gates access.** Every answer only orders Home and picks a default
   filter. Every module stays open whatever anyone chooses, and the screens
   say so.
3. **Ask when it's needed, not up front.** Sign-up has three required fields.
   The rest is optional: some on the company review screen, some in Settings →
   You, never as a wall before the product.
4. **Prefill from what the person already gave us, then ask them to confirm.**
   Company facts are guessed from the company's own website findings. They are
   never saved without the person seeing them on the review screen.
5. **Data minimisation.** The profile holds no phone number, no date of birth,
   no LinkedIn scraping, no salary and no location finer than what the
   company's own profile already holds.
6. **Consent before any cross-workspace use.** That consent is off by default.

## What is asked, when, and whether it is required

| Field | Where | Required | Default | Used for today |
|---|---|---|---|---|
| Name | Sign-up (About you) | Yes | From the account | Signatures, team lists |
| Job title | Sign-up | Yes, any text (search over about 140 titles, custom titles accepted) | Empty | Shown to teammates; drives the three below |
| Department | Sign-up, shown once a title is entered | No | Derived from the title | Home layout |
| Seniority | Sign-up, shown once a title is entered | No | Derived from the title | Home layout (entry-level sales → outreach queue) |
| Home leads with (`role`) | Sign-up, shown once a title is entered | Always set | Derived from department and seniority | Section order and default filter on Home |
| Company name | Sign-up | Yes, unless "No company yet" | From the email domain | Workspace name |
| Website | Sign-up | No | From the email domain | Reading the site, only if ticked (P1-7) |
| Industry | Company review screen | No | Guessed from the site's findings | Stored for matching (see below) |
| Business type | Company review screen | No | Guessed from the site's findings | Stored for matching |
| Company size | Company review screen | No | Empty (a site rarely says) | Stored for matching |
| Employment type | Settings → You | No | Empty | Profile only |
| Specialisations (up to 8) | Settings → You | No | Empty | Profile only |
| Matching across Huntloop | Settings → You | No | **Off** | Nothing reads it yet |

Home layouts (`profiles.role`) went from seven to eleven. The four new ones
are recruiting, partnerships, procurement and operations. Each is an ordering
in `lib/data/personalization.ts`.

## How it feeds the Knowledge Network, and lowers cost

- **Normalised values, not free text.** Department, seniority, industry,
  business type and size are closed sets with database CHECKs. Matching can
  filter on them in SQL. With free text, every comparison would need a model
  or a fuzzy match.
- **Derived in code.** Reading the title and the company replaces what would
  otherwise be a classification call per person and per company.
- **Confirmed by a person.** A fact somebody confirmed for their own company
  is a first-party record. It is worth more than any guess. Later lookups can
  reuse it instead of buying it from a data provider or asking a model again.
- **Planned (Knowledge Network, plan P2–P3), not built:**
  - Company facts seed the shared company record that discovery and Exchange
    matching query.
  - Titles from consenting people, aggregated and without names, tune the
    title rules and the buying-group roles used in people discovery.
  - Specialisations become match terms for partnerships and recruiting.
  - The title and seniority inform the voice of drafts.
  - Each of these will read `network_consent` before touching
    another workspace's data, and the privacy page will say when one goes
    live.

## Privacy

- Teammates can see the profile through the existing co-member read policy.
  Nobody outside the workspace can see it.
- The privacy page lists the new fields and the consent.
- Cross-workspace use needs `network_consent`. Turning it on records the time
  in `network_consent_at`. Turning it off clears that time.
- Account deletion removes the `profiles` row as before. Nothing new is stored
  elsewhere.

## Before migration 0102 is applied

The code checks for the migration before reading or writing the new columns
(`hasProfileDetailsSchema`):

- Sign-up still works.
- The title is not saved. Settings → You asks for it again once the migration
  is applied.
- The four new layouts are stored as the balanced layout.
- Company facts are skipped.
