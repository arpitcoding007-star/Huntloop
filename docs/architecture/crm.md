---
description: The HubSpot connector. What it pushes, what it refuses to do, and why it has no trigger.
---

# CRM integration

> **Layer:** Public · **Audience:** engineering, product

One destination: **HubSpot**. `packages/crm`.

## Why this is not shaped like `packages/providers`

The provider package abstracts *reading* from several interchangeable vendors
behind one capability interface: the whole design rests on Apollo, Hunter and
ZeroBounce being able to answer the same question.

CRM sync is the opposite shape:

| | Providers | CRM |
|---|---|---|
| Direction | Read | **Write** |
| Vendors | Three, interchangeable | One |
| Credential | Deployment-wide env var | **Per organisation** |
| Routing | A registry | None needed |

There is no shared, deployment-wide credential to route through a registry, and
building a five-vendor abstraction over one real implementation would be the
premature-abstraction failure the rest of this codebase avoids.

## The surface

Deliberately narrow: **three objects and one read-back**.

| Operation | Purpose |
|---|---|
| `upsertCompany` | Company by domain |
| `upsertContact` | Contact by email |
| `createDeal` / `updateDealHuntloopFields` | The opportunity as a deal |
| `ensureDealProperties` | Creates Huntloop's custom properties on first use |
| `associate` | Links company ↔ contact ↔ deal |
| `getDealStage` | **The only read.** |

What a deal carries into HubSpot:

```ts
interface CrmDealInput {
  name: string;
  score: number | null;   // 0–100; null when the dimension is UNKNOWN
  whyNow: string;         // the opportunity's own explanation, never rewritten
  evidenceUrl: string;    // a link back, for a rep who wants the evidence
}
```

`whyNow` is **never rewritten for HubSpot's audience**. `score` is `null` rather
than `0` when unmeasured. The same rule as everywhere else.

## Connection and credentials

```mermaid
sequenceDiagram
  participant A as Admin
  participant S as /settings/integrations
  participant DB as hubspot_connections
  participant HS as HubSpot
  A->>S: Paste a private-app token
  S->>HS: Verify + read hub id
  S->>DB: Store encrypted (AES-256-GCM)
  Note over DB: RLS makes the row admin-only
  Note over S: access_token is never in a SELECT list
```

* Admin-only, both in the action and at the RLS layer (`0028`).
* The token is encrypted at the **application** layer with
  `MAILBOX_ENCRYPTION_KEY`, the same key that protects mailbox OAuth tokens.
* `lib/data/integrations.ts` leaves `access_token` **out of the query** rather
  than trusting every caller to remember not to render it. This is a Server
  Component read that ends up serialized into the page a browser receives.
* Connecting is **refused** when the encryption key is unset, rather than
  storing a token in plain text.
* A non-admin member gets an RLS-refused read, which this screen renders as
  "not connected": a defensible default, since a member who cannot see the
  connection cannot act on it either.

### Why one encryption key, and why the name is wrong

`MAILBOX_ENCRYPTION_KEY` was named when mailboxes were the only thing it
protected. The CRM stores the same *kind* of thing. A token belonging to the
customer, not to us. Two keys would double what a rotation has to touch and
protect nothing the first does not. The variable keeps its name because
renaming one already set on a live deployment trades a real outage for a tidier
word.

**Rotating it makes every connected mailbox and CRM need reconnecting.**

## Why encrypt when the database is already private

These are not our secrets. A refresh token for a customer's Gmail account
grants read and send on their real mailbox, indefinitely, and it survives every
rotation of our own credentials. **RLS protects it from other tenants;
encryption protects it from a backup file, a log line, a snapshot shared with
support, and a PostgREST misconfiguration**. All of which are ways rows leave a
database without anyone breaching it.

AES-256-GCM from `node:crypto`. No dependency, and *authenticated*: a
ciphertext that has been altered fails to decrypt rather than decrypting to
something else. A random 12-byte IV per encryption, stored alongside; reusing
an IV under GCM is not a weakness, it is a break.

## Two design decisions worth understanding

### Per opportunity, never a whole table

A HubSpot company or contact with **no opportunity behind it** is exactly the
undifferentiated list this product exists not to produce. Sync is triggered per
opportunity: a rep pushing the ones worth a CRM record, from the opportunity's
page or as a selection on the Opportunities list (up to 200 at a time). Either
way each opportunity becomes its own `sync_hubspot` job on the next ticks;
introductions from the Exchange are never pushed.

### What a deal carries

| HubSpot property | What it holds |
|---|---|
| `huntloop_score` | The latest score, 0 to 100; left out when unknown |
| `huntloop_why_now` | The opportunity's own reason, unedited |
| `huntloop_evidence_url` | A link back to the opportunity and its evidence |
| `huntloop_evidence_date` | The date of the newest live signal, so a rep can filter deals by how old the reason is |
| `huntloop_score_reasons` | The score taken apart: strongest and weakest measured dimension, and which were not measured |

Dates and reasons are only ever set, never cleared: an empty value would wipe
something the rep already relies on.

### Already in the CRM, before the first email

Before drafting an enrollment's opening message, `advance_enrollments` asks
HubSpot about the company by domain (`packages/jobs/src/crm-standing.ts`).

| HubSpot has it as | What happens |
|---|---|
| A customer (lifecycle stage, or any won deal) | Held, with the reason |
| An open deal Huntloop did not create | Held, with the reason |
| Known, a lost deal, Huntloop's own deal, or not there | Goes on |
| HubSpot is busy or down | Waits 15 minutes and asks again |
| The token is revoked | Goes on, and the connection says so |

The answer is stored as a sourced fact on the opportunity. A person overrides
it with Resume: an enrollment older than that fact has already been held once,
so it is not asked about again. A hold covers every waiting enrollment of the
opportunity, so a second campaign cannot send what the first one held.

CRM facts are for the seller only. Evidence whose field starts with
`hubspot_` is never given to the model that writes emails.

### A deal is created exactly once

A deal has no natural search key, so the only thing standing between "sync
twice" and "two deals for one opportunity" is remembering the id from the first
push. `external_ids` is checked **before** `createDeal` is ever called,
reusing the existing generic identity table rather than inventing a second one.

### A HubSpot stage change becomes evidence, not a status write

```mermaid
flowchart LR
  A[Rep moves the deal in HubSpot] --> B[getDealStage]
  B --> C[(evidence row, sourced)]
  C -.does NOT.-> D[opportunities.status]
```

HubSpot's stage is a real, citable fact about what a rep did in their CRM, and
it is recorded with its source, **not silently promoted into overwriting a
status Huntloop's own scoring engine is responsible for.**

Whether that should change is open decision #2.
It needs a real rep's opinion and a source-of-truth table, written *before*
inbound sync exists rather than after.

## The gap

{% hint style="danger" %}
**`sync_hubspot` has no trigger.** It is registered, tested (20 checks in
`verify-crm.ts`) and enqueued by nothing. Connecting HubSpot today records a
connection and pushes nothing.

The fix is small: an action on the opportunity page, or a fan-out from
`schedule_syncs` (which already exists and already sweeps on a cadence). See
[Technical debt](../status/README.md).
{% endhint %}

## Adding a second CRM

Not planned. The day it becomes real, `contract.ts` is the seam, it is already
vendor-neutral in its type names. What would need to be added is a per-org
routing decision, because unlike providers, the credential belongs to the
customer rather than the deployment.

## Slack and webhook alerts (0108)

Separate from the CRM push: one Slack channel and one webhook per workspace,
set up by an owner or admin under Settings → Integrations. A trigger on
`opportunities` queues a delivery when an opportunity turns hot; the
`send_outbound` job claims it, reads the opportunity as it is then, posts,
and reports back. A daily summary is queued once per day. A delivery row
holds ids, never text, so an erasure leaves nothing behind in it.

What is never sent: opportunities in a members-only project, Exchange
opportunities, and any person. The message names the company, its priority,
the reason and a link back.

The address is sealed with `encryptSecret` (for Slack it is a password in
itself) and only its host is shown. It must be https on the standard port;
Slack must be `hooks.slack.com/services/…`. It is refused when it resolves
into a private network, when saved and again on every send, and the
connection itself goes through `guardedAgent`, so a name that changes its
answer is caught. Redirects are not followed. After five deliveries in a row
are given up on, the address is switched off with the reason shown.

**Checking a webhook signature.** Each request carries `x-huntloop-event`,
`x-huntloop-delivery` (its id, the same as `id` in the body) and
`x-huntloop-signature: t=<unix seconds>,v1=<hex>`, where `v1` is HMAC-SHA256
of `<t>.<raw body>` with the signing secret shown once when the address was
saved. Recompute it over the raw body, compare in constant time, and refuse a
`t` more than five minutes old. Saving a new address makes a new secret.

## Related

* [Data providers](providers.md)
* [Feature reference](../product/features.md#crm)
* [Security model](../security/model.md)
