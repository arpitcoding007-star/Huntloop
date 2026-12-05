---
description: How the legal pages, the compliance register and the code stay in step as the product and the law change.
---

# The compliance loop

> **Layer:** Internal · **Audience:** owner, engineering, Claude

Legal documents rot in two ways: the product changes under them, or the law
changes around them. The loop catches the first automatically and the second
on a schedule.

## 1. On every build: the audit

`npm run audit:site` (`scripts/audit.mjs`) runs these checks. A **fail**
stops the build; a **warn** is reported.

| Check | What it enforces | Level |
|---|---|---|
| LEGAL-01 | Counts the facts and decisions still PENDING in `lib/legal.ts` | warn |
| LEGAL-02 | While any is PENDING, every legal page is noindex, disallowed and unlinked | fail |
| LEGAL-03 | The privacy, terms and acceptable-use pages exist | fail |
| LEGAL-PAGES | Every entry in `LEGAL_PAGES` has a page with the noindex gate | fail |
| LEGAL-PROC | Every `PROCESSORS` evidence path exists; every provider adapter, every CRM, and every known outbound service in the code has a row | fail |
| LEGAL-COOKIES | Every file that writes a cookie is named in some `COOKIES` row's evidence | fail |
| LEGAL-FRESH | The compliance register was reviewed within 90 days | warn |

So: add a vendor without disclosing it, or a cookie without listing it, and
the build fails with the file to fix.

## 2. On every change that touches data: the triggers

Changes in these places mean a legal page may now be wrong. Whoever makes the
change (person or Claude) updates the listed place **in the same commit**.

| If you change | Then check |
|---|---|
| `packages/providers/src/adapters/*`, `packages/crm/*`, a new `fetch("https://…")` to a vendor | `PROCESSORS`; `/legal/subprocessors`; DPA notice period (customers must be told before a new sub-processor) |
| Any cookie, `localStorage` or `sessionStorage` key | `COOKIES` / `DEVICE_STORAGE` |
| A new column holding personal data, especially about prospects | `PROSPECT_FIELDS`, [ropa.md](ropa.md), `erase_contact()` and `export_contact()` must cover it |
| `packages/ai/src/models.ts` task list | `/legal/ai` task table |
| Sending defaults, frequency caps, unattended sending, unsubscribe | Terms "Your obligations when sending", [LIA](legitimate-interests-assessment.md), `/legal/ai` |
| Retention jobs, `WORKSPACE_PURGE_DAYS` | Privacy "How long we keep it", DPA "At the end" |
| `apps/web/vercel.json` regions or the Supabase region | `HOSTING`, transfer sections |
| Security controls in docs/security/model.md | `/legal/security` |
| Anything billing | Terms "Paid plans" (C-8) |
| Turning on `HUNTLOOP_EXCHANGE` in production | C-7 first |

## 3. Every quarter: the review

Run `/compliance-audit` in Claude Code. It:

1. re-reads the code against every legal page and the register;
2. re-checks the law for each market in [markets.md](markets.md) (the Digital
   Omnibus, US state laws, DPDP phase dates, AI Act guidance);
3. updates the register: new findings, closed items, and the **Last
   reviewed** date (which resets LEGAL-FRESH);
4. fixes what code alone can fix and lists what needs the owner or counsel.

It never invents a legal fact, and never fills a PENDING value.

A recurring scheduled run can be set up with `/schedule` if wanted.

## 4. When a fact or decision is supplied

Fill the value in `apps/web/lib/legal.ts`. When the last one is filled,
`legalIsComplete()` turns true and, with no other change, the pages become
indexable, the footer and sign-up form link them, and security.txt goes live.
Before that commit: have counsel read every page as rendered, and update each
page's `updated` date.
