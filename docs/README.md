---
description: >-
  The single source of truth for Huntloop's product, architecture and current
  status, written from the code rather than from the plans.
---

# Huntloop documentation

Huntloop is **AI-native sales intelligence** for B2B sellers. Most tools help a
salesperson *find* prospects. Huntloop exists to answer a harder question:

> **Why is this company worth contacting right now, and what should we say?**

The unit of the product is a **qualified opportunity with evidence**, not a
lead.

```
SIGNAL  →  CONTEXT  →  INTENT  →  OPPORTUNITY  →  ENGAGE  →  LEARN
```

{% hint style="warning" %}
**Read [Status](status/README.md) first.** The engine that does research,
scoring, contact finding, sending and learning is built and tested, but it is
not yet running in production. Pages in this book describe how each part
works; the status page says which parts are operational today.
{% endhint %}

***

## How to read this book

| If you are… | Start with |
|---|---|
| New to the product | [What Huntloop is](product/what-it-is.md) → [Status](status/README.md) → [Core workflows](product/core-workflows.md) |
| A new engineer | [Architecture overview](architecture/overview.md) → [Development setup](developer/setup.md) |
| Checking what exists | [Status](status/README.md) → [Feature reference](product/features.md) |
| A designer | [Design system](architecture/design-system.md) → [User journeys](product/user-journeys.md) |
| Evaluating security or privacy | [Security model](security/model.md) → [Privacy](security/privacy.md) → [Legal](legal/README.md) |
| An AI agent working in the repo | [Code conventions](developer/conventions.md) + [Documentation conventions](meta-documentation-conventions.md) |

***

## The three rules everything else follows from

These are enforced in the schema, in the AI layer, in the colour palette and in
CI.

1. **Fact ≠ inference ≠ unknown.** Every claim carries which one it is. An
   inference is never silently promoted to a fact, and "we don't know" is a
   valid, first-class answer. Enforced by a `CHECK` on `evidence.claim_kind`,
   by `packages/ai/src/claims.ts`, and by the `ClaimBadge` component.
2. **Scores are explainable.** Eight named dimensions, each shown. There is no
   weights column and no invented arithmetic. An unmeasured dimension reads
   **UNKNOWN**, never zero.
3. **Why now.** A strong opportunity has a recent trigger, and old evidence
   stops counting as current.

A fourth rule governs this documentation: **the code outranks every document
on the question of what exists.** A requirement described in a plan is not
evidence that it is implemented, and nothing planned is described here as
existing.

***

## Where the truth lives

| Question | Single source |
|---|---|
| What is operational, switched off, planned or discontinued | [Status](status/README.md) |
| Every capability and its status | [Feature reference](product/features.md), generated from `brochure/catalogue.mjs` |
| What shipped, and when | [`CHANGELOG.md`](../CHANGELOG.md); the public changelog and "What's new" are generated from it |
| The database schema | [Schema reference](spec/generated/schema-reference.md), generated from the migrations |
| Legal facts, sub-processors and cookies | `apps/web/lib/legal.ts`, which the public legal pages render |
| Environment variables | [`.env.example`](../.env.example) and [Environment variables](developer/environment-variables.md) |

***

## What is public and what is not

This repository is public, so this book holds only what may be read by anyone:
how the product works, how the code is built, and its status. Three layers
apply across all Huntloop material:

| Class | Who may read it | Where it lives |
|---|---|---|
| **Public** | Customers, visitors, developers, anyone | The website, this book, the code |
| **Internal** | The team and authorised people | Kept outside this repository: operational runbooks, audit reports, decision records, roadmap plans |
| **Confidential** | Founders and named individuals | Kept outside this repository: pricing and cost models, strategy, the owner's action list, legal workings, open security findings |

No page in this book contains a secret, a key, a token, or a live credential.
Real values live only in the deployment platform and in local `.env.local`
files, which are never committed.
