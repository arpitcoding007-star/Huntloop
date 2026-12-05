---
description: Route structure, the data-loading contract, the three data states, theming, and accessibility.
---

# Frontend

> **Layer:** Internal / Developer · **Audience:** engineering, design

Next.js 16, App Router, Turbopack, React 19 Server Components by default.
Client components exist only where interaction requires them.

## Route groups

Route groups are folder conventions, not URL segments.

| Group | URLs | Purpose |
|---|---|---|
| `(marketing)` | `/`, `/discover`, `/for/[useCase]`, `/compare/[approach]` | Public funnel; indexed, in the sitemap |
| `(auth)` | `/login`, `/signup` | Magic link + Google |
| `(onboarding)` | `/welcome/*` | Seven-step setup |
| `(app)` | `/orgs`, `/[org]/*` | The product |
| – | `/invite/[token]`, `/unsubscribe/[token]`, `/kitchen-sink` | Public, token-scoped or design gallery |

## The product destinations

```mermaid
flowchart TD
  H[Home]
  subgraph Discover
    D1[Opportunities]
    D2[Companies]
    D3[Research a company]
    D4[Import a list]
    D5[Searches & sources]
  end
  subgraph Contacts
    C1[People]
    C2[Saved lists]
  end
  subgraph Outreach
    O1[Needs you]
    O2[Drafts & campaigns]
    O3[Inbox]
    O4[Outreach log]
  end
  P[Pipeline]
  subgraph Learn
    L1[Performance, Intelligence, Competitors]
    L2[What we've learned, Experiments, Prospect demand, Memory]
    subgraph AI Assistant
      A1[Conversations]
      A2[Business knowledge]
      A3[AI context]
      A4[Preferences & instructions]
      A5[Assistant settings]
    end
  end
  subgraph Settings
    S1[Workspace: Overview, General, You, Team, Usage & activity]
    S2[Outbound: Mailboxes & domains, Sending rules]
    S3[Data: Scoring, Integrations, Data & privacy]
    S4[Admin: Engine, AI spend]
  end
```

Seven sections since the redesign (`design/redesign/`, SPEC §5): Home,
Discover, Contacts, Outreach, Pipeline and Learn in the rail, Settings at the
foot, and Exchange while its flag is on. `SectionDef.groups` adds group
headings inside a panel (AI Assistant in Learn; Workspace, Outbound, Data and
Admin in Settings). A page may sit under a parent whose path is not a prefix
of its own (Who buys it, `/settings/icp`, under Business knowledge); the trail
links such a parent by its own path.

The AI Assistant is two surfaces on one system: the top-bar panel
(`AssistantPanel`, ⌘J) and the pages under Learn → AI Assistant read the same
conversations through the same server actions and permission checks. Expand
opens the panel's thread on the full page; nothing is copied between them.

### The route registry

Every in-app route is listed once in `apps/web/lib/navigation/registry.ts`: its
path, label, section, parent, icon, and any badge, count or deployment flag. The
sidebar's sections, the command bar's pages, the location trail, the tab
titles (`routeMetadata`) and the active-row rule are built from it, and
`scripts/audit.mjs` imports it directly: `NAV-01` checks every nav route
exists, `NAV-04` that every `page.tsx` under `[org]` has an entry, and
`NAV-05` that each page's heading is its label. Pages add their own command
bar entries while mounted through `lib/page-commands.tsx`. It is plain data
with no imports, so a Server Component, the client shell and Node can all
read it. Icons are names, mapped to Lucide components in
`icons.ts`. The plan it serves is `design/navigation/PLAN.md`.

### The `unbuilt` flag

The registry and `Sidebar` support an `unbuilt` flag that renders an item as a **label rather
than a link**. For most of the project's life two thirds of the nav pointed at
404s. The rule is: the flag comes off in the same commit that adds the page.
All 19 have had it removed, so no item carries it today. **Keep the flag and
the rule**, because `NAV-01` in `scripts/audit.mjs` fails the build for a nav
item pointing at a route that does not exist, which makes "add the label, not
the link" the cheaper option rather than a discipline to remember.

## The data-loading contract

Every read goes through `apps/web/lib/data/*`. There is one module per domain
and every loader returns `Loaded<T>`:

```ts
interface Loaded<T> {
  data: T;
  source: "live" | "unconfigured" | "no-schema";
}
```

The helper that enforces it:

```ts
export async function load<T>(
  live: (db: TenantClient) => Promise<T>,
  fallback: () => T,
): Promise<Loaded<T>>
```

{% hint style="warning" %}
**A failing query inside `live` is deliberately not caught.** A configured
deployment that quietly downgraded to fixtures on error would hide an outage
behind plausible-looking numbers, and the user would make decisions on them.
{% endhint %}

### The three data states

```mermaid
stateDiagram-v2
  [*] --> unconfigured
  unconfigured --> no_schema: credentials added
  no_schema --> live: migrations applied
  unconfigured: no Supabase credentials - fixtures
  no_schema: credentials work, tables missing
  live: connected and migrated
```

`no-schema` is a **normal step in setup**, not a crash. You get keys before you
get tables. It used to surface as a 404 on every page, which reads as "the app
is broken" rather than "you have one command left to run".

Two different banners, and the difference is the point:

| Component | Answers | Quiet when |
|---|---|---|
| `DataSourceBanner` | "Is this deployment connected to a database?" | `source === "live"` |
| `DemoFigures` | "Are *this screen's* figures invented?" | Never: a screen renders it or does not |

`DemoFigures` has no quiet state on purpose. A screen renders it while its
numbers do not come from the database, and stops on the commit that wires it
up: a change a reviewer can see, unlike a banner that silently stops
appearing. The `FEAT-DEMO` audit check fails the build if a `/[org]` screen
does neither.

## Roles and rendering

`lib/data/membership.ts` returns a `Viewer`:

```ts
type Viewer = { kind: "member"; orgId: string; role: Role } | { kind: "demo" };
```

`"demo"` is a **third state**, and collapsing it into either of the others is
the bug worth avoiding. Before the migrations are applied there is no
`memberships` table, so there is no role. Treating that as `viewer` would make
the whole app appear read-only during setup; treating it as `owner` would be
inventing a fact.

| Helper | Question |
|---|---|
| `canWrite(viewer)` | May this viewer change things? (everyone but `viewer`) |
| `canAdmin(viewer)` | May they change the organisation itself? |
| `canSpend(viewer)` | May they trigger work that costs money? |

{% hint style="info" %}
This is **not** an authorization check. RLS is the authorization check.
Everything here decides what to *render*. Hiding a button is a courtesy, not a
control: the moment it is treated as a control, someone will move a policy out
of Postgres to match.
{% endhint %}

`currentViewer` is wrapped in React `cache()`, so the org layout and the page
inside it share one lookup rather than each paying for `auth.getUser()` plus a
join.

## proxy.ts

Formerly `middleware.ts`; Next 16 deprecated that name. Three jobs, in order:

1. **Refresh the Supabase session.** Server Components cannot set cookies, so
   without this tokens expire mid-session and the user is silently logged out
   on a navigation.
2. **Bounce anonymous visitors off `/[org]/*`.** A convenience, not the boundary.
3. **Mint the per-request CSP nonce**, and put it on the *request* headers as
   well as the response. That is how Next learns it and stamps it onto its own
   inline bootstrap scripts.

Public prefixes, each for a stated reason:
`/login`, `/signup`, `/auth`, `/kitchen-sink`, `/api/csp-report`,
`/unsubscribe`, `/api/unsubscribe`, `/discover`, `/for`, `/compare`.

When Supabase is unconfigured, or the schema is not applied, the guard passes
everything through: otherwise demo mode would be unreachable.

## Theming

Three preferences: **System / Light / Dark**, stored in the `hl-theme` cookie
and rendered into `data-theme` server-side for a flash-free first paint. Only
`"system"` needs the blocking inline script (`THEME_INIT_SCRIPT`), which
resolves from `matchMedia` before any content paints and keeps following the OS
live via a `change` listener.

Dark is the default: with no stored preference the cookie parser returns
`"dark"`, and a pick is kept as picked.

Light is **not an inversion of Dark**. Both are Monochrome & Blue (Meridian
blue on neutral greys), with each colour chosen for its own ground. See
[Design system](design-system.md).

## Accessibility

* A skip link is the **first focusable element in the document**, every
  authenticated page renders ~17 nav items before `<main>`.
* The mobile drawer closes on `Escape`; a nav dismissible only by pointer is a
  keyboard trap on the one breakpoint where it covers the page.
* `DataTable` rows without `onRowClick` are **not focusable**, because they do
  nothing.
* Nothing is communicated by colour alone. Priority ships with the word and a
  dot shape.
* `eslint-plugin-jsx-a11y` runs in CI; 90 Playwright tests cover focus order and
  responsive behaviour on desktop and mobile viewports.

## Performance

* Internal links use `next/link`, enforced by `PERF-01`.
* `npm run audit:bundle` budgets the **shared client chunks** after a build and
  fails CI if they grow.
* PostHog is server-side (`posthog-node`) rather than the ~50 kB browser SDK.
  Every onboarding step transition already passes through the server.
* Sentry Session Replay is deliberately **not** enabled: a replay of the
  opportunity page records a named prospect's research.

## Related

* [Design system](design-system.md)
* [Backend and server actions](backend.md)
* [Security model](../security/model.md)
