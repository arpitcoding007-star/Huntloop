# Disposition of every screen and capability

**3 December 2026.** Part of the redesign plan ([SPEC.md](SPEC.md)). Each row has one verdict:

* **retain**: keep as it is;
* **improve**: make it better in place;
* **simplify**: cut it down;
* **merge**: fold it into another screen;
* **relocate**: move it elsewhere in the nav;
* **automate**: Huntloop does it instead of asking;
* **replace**: swap it for something new;
* **remove**: delete it;
* **introduce**: new.

The "New home" column uses the sections in SPEC §7. "Screens" points at [INDEX.md](INDEX.md). A migration is named only where one is needed. Every route is from `apps/web/lib/navigation/registry.ts` (`CODE`).

## Public and sign-in

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Home page | `/` | retain | – | Out of scope, rebuilt 25 Nov | – | – |
| Research before sign-up | `/discover` | improve | – | Its domain feeds About you, so nothing is retyped | `signup/page.tsx` already reads it | 02 |
| Sign up | `/signup` | improve | – | Google shown first. Magic link second | Env `NEXT_PUBLIC_AUTH_GOOGLE` (O-2) | 01, 02 |
| Check your email | `/login/verify` | improve | – | Adds "open Gmail / Outlook" and a resend timer | – | 03 |
| Sign in | `/login` | retain | – | – | – | – |
| Invitation | `/invite/[token]` | improve | – | Invitees skip objectives, and land in the inviter's section | – | – |
| Workspace picker | `/orgs` | retain | – | The switcher menu covers most uses | – | – |

## Onboarding

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Name and role | `/welcome` | improve | About you | Adds company and website, pre-filled. Compact chips | `YouForm.tsx`, `actions.ts` | 04–06 |
| First job (6 options) | `/welcome/start` | merge | Objectives | Merged with goals into one multi-select | **0083** objectives | 07, 08 |
| Company website | `/welcome/company` | merge | About you (field) | The research runs in the background instead of on screen | `research-company` task | 04 |
| Join an existing workspace | `JoinExisting.tsx` | retain | After About you | Same logic, shown when the domain matches | – | 09 |
| Goals (pick 2) | `/welcome/goals` | merge | Objectives | They only reorder the dashboard (`steps.ts:147`) | **0083** | 07 |
| ICP (5 fields) | `/welcome/icp` | relocate | Discover first visit, then Learn → AI Assistant → Business knowledge | Asked when the first hunt needs it | Route redirects | 17, 40 |
| Sources | `/welcome/sources` | automate | Discover → Searches & sources | Already pre-accepted. Now accepted with no screen | `recommend-sources` | 21 |
| Building | `/welcome/building` | replace | Sample hunt in Discover | Same stages, run on a sample, non-blocking | `first-run.ts` + `limit` | 19 |
| First results | `/welcome/review` | replace | Discover sample result | Adds hit rate, estimate, "run the rest?" | – | 20 |
| Progress bar (5 steps) | `OnboardingProgress.tsx` | remove | – | Two screens need no bar | – | – |
| `SetupCard` | `[org]/layout.tsx` | replace | Onboarding Hub | Same row-based honesty, persistent and dismissible | `org_activation` (0054) | 13, 14 |
| `PersonalStartCard` | dashboard | merge | Home starting actions | – | – | 11 |

## Home

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Command Center | `/dashboard` | improve | Home (stages Start → Early → Command Center) | No empty metrics on day one. It grows with the data | `personalization.ts`, `dashboard.ts` | 10–12, 15, 16, 38, 39 |
| Needs you | `/needs-you` | relocate | Home → Needs you | It is daily work, not a section. It is also the single approvals queue | Redirect | 38 |
| Changes since your last visit | `ChangesCard` | retain | Home (Early and later) | – | – | 38 |
| Learning news / nudge | `LearningNewsCard`, `LearningNudge` | merge | Home "What I learned" | One card, linked to the tested experiment | 0081 | 42 |
| ICP quality card | `IcpQualityCard` | relocate | Business profile | Advice about the profile belongs with the profile | – | 40 |
| Question card | `QuestionCard` | improve | Any page, via the catalog | Surfaces widened to discover, contacts and outreach | `lib/questions/catalog.ts` | 23, 25 |
| Hunt now button | `HuntNowButton` | replace | Sample hunt with confirmation | It spends without a preview today | – | 18 |
| Epistemic legend in the footer | dashboard | relocate | Help, and the hover on each badge | Repeated on every visit | – | – |
| Updates (bell) | `/updates` | retain | Home | Merged in nav step 8 | – | – |
| What's new | `/whats-new` | retain | More menu | – | – | – |

## Discover (was Hunt)

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Opportunities | `/opportunities` | improve | Discover | Adds feedback chips and the evidence-strength line | – | 21 |
| Opportunity detail | `/opportunities/[id]` | improve | Discover | Adds assumption check, feedback, share | – | 22 |
| Companies | `/companies` | retain | Discover | – | – | – |
| Company detail | `/companies/[id]` | retain | Discover | – | – | – |
| Analyze a URL | `/analyze` | improve | Discover → Research a company | Plain name, cost shown before it runs | – | 28 |
| Imports | `/imports` | improve | Discover → Import a list | Column mapping inferred, then confirmed. People lists can be enriched, with cost shown first | – | 27, 59 |
| Sources | `/sources` | relocate | Discover → Searches & sources | Sources are where Discover looks | Redirect | – |
| Saved views | `saved-views` | merge | Contacts → Saved lists (as live-filter lists) | One kind of list, usable for drafting and export | **0086** | 58 |

## Contacts

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| (none: contacts only inside records) | – | introduce | Contacts → People | "Find the right contacts" is a main objective with no page | Reads `contacts` (0016). Thin shared action over `rank-contacts` + `enrich-person` | 23, 24 |
| Buyer personas (ICP field) | `/settings/icp` | relocate | Asked on first Contacts visit. Stored in the ICP | Asked where it's used | – | 23 |

## Outreach

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Outreach (mailboxes, campaigns) | `/outreach` | improve | Outreach → Drafts & campaigns | Mailbox asked on first send, not up front | – | 25, 26 |
| Outreach log | `/outreach/log` | merge | Outreach (tab) | Two rows for one concern | Redirect | – |
| Inbox | `/inbox` | relocate | Outreach → Inbox | – | – | – |
| Channel question | `CHANNEL_OPTIONS` | relocate | First send | – | – | 26 |

## Pipeline

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Pipeline | `/pipeline` | relocate | Pipeline (its own section) | A main daily job | – | – |

## Learn (keeps its name; takes in Company → Product, ICP, Competitors)

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| Product | `/settings/product` | merge | Learn → AI Assistant → Business knowledge → What you sell | It was in two sections | **0085** provenance | 40 |
| ICP | `/settings/icp` | merge | Learn → AI Assistant → Business knowledge → Who buys it | It was in two sections | **0085** | 40, 41 |
| Competitors | `/competitors` | merge | Learn → Intelligence | Market moves and competitors together | – | 43 |
| Competitor detail | `/competitors/[id]` | retain | Learn → Intelligence | – | – | – |
| Intelligence | `/intelligence` | improve | Learn → Intelligence | Takes in competitors | – | 43 |
| Prospect demand | `/demand` | retain | Learn → Prospect demand | Owner asked to keep it | – | 43 |
| What we've learned | `/learn` | retain | Learn → What we've learned | – | 0081, 0082 | 42 |
| Performance | `/performance` | retain | Learn → Performance | Owner asked to keep it | – | – |
| (rule and habit tests) | – | introduce | Learn → Experiments | The tests from 0081–0082 get a page | – | – |
| Performance report | `/performance/report` | retain | Same | Print view | – | – |
| Memory | `/memory` | retain | Learn → Memory (team notes) | Personal preferences move to Learn → AI Assistant → Preferences | – | 60 |
| Ask Huntloop | `/assistant` | improve | Learn → AI Assistant → Conversations (full page), **plus** the top-bar AI Assistant panel | Two surfaces over one system (SPEC §6.5) | **0084** runs | 29–37, 35 |
| (what it can see) | – | improve | Learn → AI Assistant → AI context | One list pointing to where each thing lives; stores nothing | – | 60 |
| Learned preferences | `/settings/you` | relocate | Learn → AI Assistant → Preferences & instructions | Beside the assistant that uses them | **0087** for instructions | 61 |
| (assistant permissions) | – | introduce | Learn → AI Assistant → Assistant settings | What it may do without asking | **0087** | 62 |

## Settings, team and admin

| Today | Route | Verdict | New home | Reason | Dependency / migration | Screens |
|---|---|---|---|---|---|---|
| (none) | – | introduce | Settings → Overview, with search | Settings opens on a map; find a setting by what it does | – | 54, 55 |
| General (incl. plan & usage) | `/settings` | improve | Settings → Workspace → General | Plan-limit and upgrade path (O-3) | – | 45, 46 |
| You | `/settings/you` | improve | Settings → You | Takes in personal memory | – | 45 |
| Scoring | `/settings/scoring` | retain | Settings → Scoring. Opened from any score | – | – | – |
| Integrations | `/settings/integrations` | retain | Settings → Integrations. Opened on first export | – | – | – |
| Data & privacy | `/settings/privacy` | retain | Settings → Privacy | – | – | – |
| Activity log | `/settings/activity` | merge | Settings → Workspace → Usage & activity | Usage and who did what, together | – | 53 |
| (usage) | – | introduce | Top-bar usage chip and popover | What's left, from any page | – | 53 |
| Mailbox domain check | `check-mailbox-domain` job | relocate | Settings → Outbound → Mailboxes & domains | The check runs today with no page | – | 56 |
| Sending rules (scattered) | onboarding questions, Outreach | merge | Settings → Outbound → Sending rules | One place for how mail goes out | – | 57 |
| Members | `/team` | relocate | Settings → Team | A section for two pages | Redirect | 45 |
| Assignments | `/team/assignments` | relocate | Settings → Team | – | Redirect | – |
| Engine | `/ops` | relocate | Settings → Admin → Engine | Diagnostics out of daily navigation | Redirect, admin gate | 47 |
| AI spend | `/analytics` | relocate | Settings → Admin → AI spend | – | Redirect, admin gate | 47 |

## Exchange (behind `HUNTLOOP_EXCHANGE`)

| Today | Route | Verdict | Reason |
|---|---|---|---|
| All 10 Exchange pages | `/exchange/**` | retain | Out of scope for this redesign. Its own section, flag unchanged. Market demand gets a link from Learn → Intelligence when the flag is on |

## Shell and cross-cutting

| Today | Verdict | New home | Reason | Screens |
|---|---|---|---|---|
| Sidebar rail of 9 stages | simplify | Rail of 7 | §7 | 44 |
| Global bar | improve | Adds the Ask launcher to the icon strip | §6 | 29 |
| Command bar ⌘K | improve | "Ask Huntloop: …" hands over to the panel instead of navigating | – | 30 |
| `DataSourceBanner` (demo) | improve | Keeps its wording and adds `SampleLabel` on sample results | Principle 6 | 49 |
| Quota bars | improve | Plain names ("research runs", "contact lookups") | Internal names visible today | 46 |
| Mobile drawer | replace | Bottom bar plus More | – | 50–52 |
| Next-best actions | introduce | Home and the assistant suggestions, one rules table | – | 38 |
| Evidence strength line | introduce | Opportunity card and detail | – | 21, 22 |
| Contextual feedback | introduce | Opportunities, contacts, scores, drafts | Feeds `recordSignal` and the experiments | 21, 22 |
| State components `PartialResult`, `Unavailable`, `SampleLabel` | introduce | `packages/ui` | – | 48, 49 |
| Analytics events for the new funnel | introduce | `lib/analytics.ts` | Stage 2.2 | – |
