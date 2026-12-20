# Huntloop

AI-native sales intelligence for B2B sellers. Most tools help salespeople *find*
prospects; Huntloop exists to explain **why a company is worth contacting right
now**, and to draft the message from that reason.

> **SIGNAL → CONTEXT → INTENT → OPPORTUNITY → ENGAGE → LEARN**

The unit of the product is a **qualified opportunity with evidence**, not a lead.
Three rules follow from that and are load-bearing everywhere in this repository:

1. **Fact ≠ inference ≠ unknown.** Every claim carries which one it is. An inference is
   never silently promoted to a fact, and "we don't know" is a valid answer.
2. **Scores are explainable.** Eight named dimensions, each shown, with no invented
   weights. An unmeasured dimension reads UNKNOWN, never zero.
3. **Why now.** A strong opportunity has a recent trigger, and old evidence stops
   counting as current.

## Where it stands

**Read [docs/status](docs/status/README.md) before anything else.** In short, on
21 December 2026:

- **Operational in production** (`huntloop.pro`, version 0.22.0): the website,
  sign-up and sign-in, and the workspace software itself.
- **Built and tested, not yet running in production:** the engine that discovers,
  researches, scores, finds contacts, sends from the customer's own mailbox, reads
  replies and learns from outcomes. Every part is tested against stand-ins; none has
  yet run against the real outside services.
- **Built and switched off by decision:** the Exchange, the shared company record,
  connected assistants (until a workspace turns them on).
- **Not built:** billing. There is no payment path and no public price.
- **Drafts:** the legal pages, which stay unlinked and out of search until the
  company facts are supplied and a lawyer has read them.

Every capability, with its status, is in the generated
[feature reference](docs/product/features.md). What shipped, by release, is in
[CHANGELOG.md](CHANGELOG.md).

## Documentation

[`docs/`](docs/README.md) is the single source of truth for the product, the
architecture and the status, and the code outranks it on what exists. It is
published as a GitBook (`.gitbook.yaml`).

This repository is public, so it holds only **public** material: the code, how it
works, and its status. **Internal** material (operational runbooks, audit reports,
decision records, roadmap plans) and **confidential** material (pricing and costs,
strategy, legal workings, open security findings, the owner's action list) are kept
outside it. See [Documentation conventions](docs/meta-documentation-conventions.md).

## Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind v4 |
| Backend | Supabase: Postgres, Auth and Storage, with tenant isolation by row-level security on every table |
| Jobs | A durable queue in Postgres, driven by `/api/jobs/tick` (or Inngest) |
| AI | Claude (Anthropic), behind `packages/ai` |
| Hosting | Vercel |

Third-party services and why each is used are listed in
`apps/web/lib/legal.ts` (the source of `/legal/subprocessors`) and in
[Data providers](docs/architecture/providers.md).

## Layout

```
apps/web            Next.js app: website, product, API routes, MCP server
packages/ui         Design system: tokens and components
packages/db         Migrations, RLS policies, Supabase clients, schema tooling
packages/jobs       The engine: queue, runner, job handlers, sweepers
packages/ai         AI tasks, prompts, model routing, spend tracking
packages/providers  Data provider adapters behind one call seam (cache, budget, breaker, ledger)
packages/crm        HubSpot integration
```

## Local development

Requires Node 22.12+ (`engines` in `package.json`).

```bash
npm install
cp .env.example apps/web/.env.local   # then fill in what you need
npm run dev                            # http://localhost:3100
```

Without Supabase variables the app runs on clearly marked demo data. The design
system gallery is at `/kitchen-sink` in development only.

```bash
npm run verify          # typecheck · lint · tests · site audit · build · bundle budget
npx playwright test     # browser tests, desktop and mobile
npm run test:e2e:live   # the live suite, against a real build and database
```

`npm test` runs every migration against an in-process Postgres (PGlite) and asserts
what the schema must enforce, including that **one organisation cannot read or write
another's rows**, run as a non-superuser so row-level security genuinely applies. It
also fails if anything under `apps/` imports the service-role client.

How to work in this repository (commits go straight to `main`; migrations wait for
the owner because a push applies them to production) is in
[CONTRIBUTING.md](CONTRIBUTING.md). Setup detail is in
[Development setup](docs/developer/setup.md).

## Credits

Created and designed by **Chandra Mani Sharma**: the product thinking, design,
architecture and connecting of the overall Huntloop system, including the Huntloop
mark. Third-party licences are in [NOTICE](NOTICE).
