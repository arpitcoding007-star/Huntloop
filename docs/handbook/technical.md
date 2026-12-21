---
description: A beginner's route through how Huntloop is built, in plain words, with a link to the detailed page for each part. Start here if Postgres, row-level security or job queues are new to you.
---

# Technical handbook

> **Layer:** Public · **Audience:** new engineers, the founder, technical evaluators · **Checked:** 21 Dec 2026 against `main`

This page explains Huntloop's technology from first principles and then hands
you to the page that holds the detail. It repeats nothing those pages say at
length, so it stays short and stays true. When it and the code disagree, the
code is right; when it and [Status](../status/README.md) disagree, Status is
right.

{% hint style="info" %}
**How to use it.** Read sections 1 to 4 once, in order (about 20 minutes).
After that, use section 5 as a map when you need to change something.
{% endhint %}

## 1. What the software does, in one picture

Huntloop helps a business that sells to other businesses decide **who to
contact this week, why, and what to say**. The loop the code implements:

```mermaid
flowchart LR
  P[Profile: who buys from me] --> F[Find companies]
  F --> R[Research and read evidence]
  R --> S[Score: eight named dimensions]
  S --> Q[Needs you: what to do today]
  Q --> D[Draft a message]
  D --> A{A person approves}
  A --> M[Send from your own mailbox]
  M --> Y[Read the reply]
  Y --> L[Learn from the outcome]
  L --> S
  S --> C[Push to the CRM]
```

Three rules run through every part, and you will see them in code comments:

1. **Fact, inference, unknown.** Every claim says which it is. A guess is never
   shown as a fact, and "we don't know" is a valid answer.
2. **Scores explain themselves.** Eight named dimensions, each shown. An
   unmeasured one reads *unknown*, never zero.
3. **Why now.** A strong opportunity has a recent, dated trigger; old evidence
   stops counting.

More: [What Huntloop is](../product/what-it-is.md),
[Vision and principles](../product/vision-and-principles.md).

## 2. The building blocks, explained

| Block | What it is, in plain words | Why Huntloop uses it | Read next |
|---|---|---|---|
| **Next.js** (React, TypeScript) | One program that serves both the web pages and the server code behind them | One language and one deployment for the whole app | [Frontend](../architecture/frontend.md) |
| **Server actions** | Functions in the server code that a button can call directly, with no hand-written API | Every write a person makes goes through one, which checks who they are first | [Backend and server actions](../architecture/backend.md) |
| **Postgres** (on Supabase) | The database: tables of rows, with rules the database itself enforces | Data integrity is enforced where the data lives, not only in the app | [Database](../architecture/database.md) |
| **Migrations** | Numbered SQL files that change the database, applied in order, never edited after release | The database's history is reproducible from nothing | [Database](../architecture/database.md) |
| **Row-level security (RLS)** | A rule on each table saying which rows the signed-in person may see or change | One company's data cannot leak to another even if app code has a bug | [Tenancy and permissions](../security/tenancy-and-permissions.md) |
| **A job queue in Postgres** | A table of "work to do later" that a worker claims, runs and records | Slow or paid work (research, sending) never blocks a click, survives crashes and is retried safely | [The engine](../architecture/engine.md) |
| **The tick** | A scheduled call to `/api/jobs/tick` that runs due jobs | Serverless hosting has no always-on worker, so something must wake the engine | [The engine](../architecture/engine.md) |
| **Claude (Anthropic)** | The AI model, called only from `packages/ai` | Research, judging and drafting; every call is bounded, costed and checked | [AI subsystem](../architecture/ai.md) |
| **Providers** | Adapters for outside data services behind one call seam | Swap or switch off a vendor without touching the rest; every paid call goes through a budget, cache and breaker | [Data providers](../architecture/providers.md) |
| **MCP** | A standard way for an outside assistant (Claude, ChatGPT) to call a small set of read-mostly tools | Customers can use their own assistant on their own workspace | [MCP server](../developer/mcp-server.md) |
| **Vercel** | The host that builds and serves the app | Pushing to `main` deploys | [Development setup](../developer/setup.md) |

## 3. Where things live

```
apps/web            The website, the workspace screens, server actions, API routes
packages/ui         Buttons, tables, panels: the design system
packages/db         Migrations, security rules, and pure decision functions
packages/jobs       The engine: queue, runner, 50 job handlers, sweepers
packages/ai         The 22 AI tasks, their prompts, model routing and spend
packages/providers  Data vendors behind one seam
packages/crm        HubSpot
```

The direction of dependency matters: `apps/web` may use every package;
packages never import the app. Details and the rules that enforce this:
[The monorepo](../architecture/monorepo.md).

## 4. Follow one thing all the way through

**A person clicks "Push to HubSpot" on a selection of opportunities.**

1. The button in `OpportunityTable.tsx` calls the server action
   `requestCrmPushManyAction`.
2. The action checks the person may write in this workspace, that HubSpot is
   connected (`org_has_hubspot`), and marks each opportunity with
   `crm_sync_requested_at`. It does no network call itself: a click should never
   wait on someone else's server.
3. On the next tick, the sweeper `schedule_followups` turns each mark into a
   `sync_hubspot` job.
4. The job reads the opportunity, its latest score, its newest signal, and its
   contact (unless that person asked not to be contacted), then creates or
   updates the company, contact and deal in HubSpot. The deal carries the score,
   the reason, the signal's date and the score's strongest and weakest
   dimensions.
5. HubSpot's stage is read back and stored as **evidence**, not as Huntloop's
   own status, and never handed to the model that writes emails.

Every feature follows this shape: **a click records intent; the engine does the
work; the result is stored with its source.** Read
[Core workflows](../product/core-workflows.md) for the others.

## 5. Changing something safely

| You want to | Do this | Proven by |
|---|---|---|
| Run it locally | `npm install`, copy `.env.example`, `npm run dev` (port 3100). With no database variables you get clearly marked demo data | [Development setup](../developer/setup.md) |
| Change a screen | Edit `apps/web/app/...`; use `packages/ui` components | `npm test`, `npx playwright test` |
| Change what the database stores | Add a **new** migration; never edit an old one. A push to `main` applies it to production, so a migration commit waits for the owner | `npm test` runs every migration in memory and checks cross-tenant isolation |
| Add background work | Add a handler to `packages/jobs` and register it | the jobs suite |
| Change an AI task | Edit it in `packages/ai`; keep the output schema strict | the AI suite and evaluations |
| Touch a database query a screen uses | Also run the live suite: `npm run test:e2e:live` | the live suite (real schema, in memory) |
| Ship | `npm run verify` (typecheck, lint, tests, site audit, build, bundle budget), then commit to `main` | CI on `main` |

**Never:** put a key in code, import the service-role database client from the
app (a test fails if you do), turn an inference into a fact, or describe a
planned feature as existing.

More: [Testing](../developer/testing.md),
[Code conventions](../developer/conventions.md),
[Environment variables](../developer/environment-variables.md),
[Troubleshooting](../developer/troubleshooting.md).

## 6. What is real today

The software is built and tested; the engine is not yet switched on in
production, so research, sending and learning have only run against stand-ins.
The live state of every part is on [Status](../status/README.md) and in the
[Feature reference](../product/features.md). Unfamiliar words are in the
[Glossary](../reference/glossary.md).

## Keeping this page true

Update it in the same commit as a change that makes it wrong: a new package, a
new building block, a different count of handlers or AI tasks, or a change to
how a click becomes work.
