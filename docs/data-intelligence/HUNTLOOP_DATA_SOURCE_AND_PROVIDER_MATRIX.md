# Data source and provider matrix

Status as of 2026-12-08. This repository is public, so commercial detail stays
high-level here: no negotiated prices, no contract text. In code, each
provider's terms are recorded in `packages/providers/src/licence.ts`, and
**every entry is `reviewed: false`**. Until a person has read the actual
contract, Huntloop treats every provider's data under the strictest terms:
it is used inside the workspace that paid, it is never copied to another
workspace, and it never enters the shared record.

What follows comes from public pages read on 2026-12-08. It is **not**
legal advice and is no substitute for reading the contracts.

## 1. Sources by ingestion path

| Source | Path | Used for | May enter the shared record? | State |
|---|---|---|---|---|
| A member's own addresses and profile | Contributor | Discovery, Reveal | Only under the member's live grant | Done (0105), in prod; engine not running |
| A company's own facts and role addresses | Contributor | Company card, alternatives | Yes, as `owner_published`, under `org_kn_contribution` | Done (0105), in prod; engine not running |
| Company websites (own domain only) | Crawl | Role addresses, published work addresses, facts | Facts and role addresses with evidence: yes. Personal work addresses: only into the requesting workspace for now | Partial: on-demand only, flag off (F-5) |
| Public registries (e.g. UK Companies House, GLEIF LEI) | Crawl / bulk | Company identity, legal names, numbers | Likely yes; licence to confirm | Proposed |
| Apollo | Licensed | Person match, work email | No | Seam done, keys not set |
| Hunter | Licensed | Domain email patterns and finder | No | Seam done, keys not set |
| ZeroBounce | Verification | Deliverability of an address | Only the verification result, attached to an address the workspace holds | Seam done, keys not set |
| Firecrawl / Exa | Crawl tooling | Fetching and searching public pages | The tool's output is the site's content, so the site rules above apply | Done, owner sets keys |
| People Data Labs | Licensed (candidate) | Bulk or API person and company data | Unknown until contract | Not integrated |
| Bounces, replies, owner codes | Signals | Confidence of an address | The signal only, not the content | Partial |

## 2. What the public terms suggest

**Apollo.** Apollo's own guidance says that powering a customer-facing
product, sharing data with customers or reselling it needs a separate
agreement with custom pricing, and its API terms require authorisation for
product integrations. Huntloop calls Apollo on behalf of one workspace, which
is a product integration, so a partner or data agreement is likely needed
before any production use, quite apart from shared reuse. Sources:
[API terms](https://www.apollo.io/terms/api),
[using the API as a data source](https://www.apollo.io/insights/how-can-i-use-the-apollo-api-as-a-data-source-for-my-own-application),
[terms of service](https://www.apollo.io/terms).

**Hunter.** Hunter's content policy prohibits sharing or reselling Hunter
data to third parties without permission, and it excludes bulk export of
individual-level data for redistribution. Per-workspace lookups shown to that
workspace look compatible. Pooling across workspaces does not. Sources:
[content policy](https://hunter.io/transparency/content-policy),
[terms](https://www.hunter.io/terms-of-service),
[DPA](https://hunter.io/data-processing-agreement).

**People Data Labs.** PDL sells API access and annual data licences, whole
or subset, with quarterly updates as standard. A licence needs a call to
vet the use case and set a price. The redistribution terms sit in its
services agreement, which was not read for this document. Sources:
[data licence overview](https://docs.peopledatalabs.com/docs/data-license),
[getting started with a licence](https://docs.peopledatalabs.com/docs/getting-started-dl).
**No purchase is proposed.** This needs founder approval in any case.

**Public registries.** Companies House offers free bulk company data, and
GLEIF publishes LEI records. Neither licence was confirmed in this pass.
Source: [Companies House data products](https://www.gov.uk/guidance/companies-house-data-products).

## 3. Decision table for a licensed field

Before any licensed field may leave the workspace that paid for it, someone
must record in `licence.ts`:

1. `reviewed: true`, who reviewed it and when;
2. `crossWorkspaceReuse` — may a result bought for workspace A be shown to
   workspace B?
3. `sharedRecord` — may it be stored in the shared Knowledge Network?
4. retention — how long it may be cached;
5. attribution — must the source be shown?

`mayEnterSharedRecord(provider)` reads exactly these fields. Today it returns
false for all of them, and an unknown provider gets the strictest defaults.

## 4. What Huntloop does not use

- Social-network profile scraping.
- Breach or leak corpora.
- The content of anyone's mailbox or chat to harvest addresses.
- A third party's details uploaded by a workspace, for anyone but that
  workspace.
