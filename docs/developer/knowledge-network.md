# Knowledge Network: the shared record

Plan P2–P3, first cut. Migration `0103_knowledge_network_core.sql`, ingest
code in `packages/jobs/src/ingest/`. It has not been applied to production and is
off at runtime until `HUNTLOOP_KN_INGEST=on`.

## What it is for

Each workspace researches, enriches and pays for the same public companies
again. The shared record keeps what a company publishes about itself once:
name, founding year, size, country, social profiles, security and sales contact
pages, description. Every workspace can then start from it instead of a fresh
fetch or a model call. Tenant data is never copied in. Workspaces keep their
own `companies` rows, and nothing records which workspace asked for a read.

## Rules, and where each is enforced

| Rule | Enforced by |
|---|---|
| No session reads or writes a `kn_*` table | RLS on with no policies; grants revoked; database test `knowledge-network-0103.ts` |
| Screens may only search | `kn_search()` RPC (signed-in only, active and public entities, at most 25 rows); audit `KN-WRITERS` |
| Only ingest code writes, and only through service functions | `kn_upsert_org`, `kn_record_fact`, `kn_refresh_search`, `kn_*_ingest` are `service_role` only; audit `KN-WRITERS` |
| A fact names the words it came from; unknown carries no value | CHECKs on `kn_facts`; `kn_record_fact` refuses an empty quote |
| Attributes are typed and registered | FK to `kn_attributes`; enum values checked against the registry |
| Removal wins | `kn_remove_domain` stores a sha256 tombstone (not the domain), hides the entity, drops it from search and cancels open jobs. `kn_upsert_org` and `kn_enqueue_ingest` refuse a tombstoned domain |
| One fetch however many asks | partial unique index on open `kn_ingest_jobs.target_key`; `kn_enqueue_ingest` counts requests |
| Two workers never take one job | `kn_lease_ingest` with `for update skip locked` and leases; only the lease holder can finish |

## What is read, and what is not

The ingest job makes two polite fetches per domain, robots.txt first:

- the homepage, for its JSON-LD organisation node and its meta description;
- `/.well-known/security.txt`.

No model runs and no paid provider is called. Phone numbers, email addresses and
people's names are not collected. A contact point is kept only as an https URL.

## Flow

1. `profile_company` (a workspace profiling a company with a domain) calls
   `requestSharedRead`. This queues `domain:<d>` in `kn_ingest_jobs`, coalesced,
   and schedules `kn_ingest` at most once a minute per workspace.
2. `kn_ingest` leases up to five open jobs. For each, `ingestDomain` reads and
   parses the site, then writes through the service functions.
3. `kn_current_facts` (view) gives the latest fact per attribute that is
   neither superseded nor expired, with freshness: fresh, ageing or stale,
   from the attribute's refresh period.

## Not built yet

The rest of plan P2–P3, in rough order:

- categories and per-category attributes (P2-2);
- claims and owner verification (P2-5);
- conditional GET and section hashing (P3-1);
- the trigram resolver and merge/unmerge (P3-4);
- open-data seeding (P3-6, costs money and needs approval);
- the refresh scheduler (P3-7);
- the company page showing shared facts beside tenant data (P3-8);
- a search screen.

`profile_company` still reads the site itself, so a company it profiles
is fetched twice when ingest is on. Reusing the `site_reads` cache for ingest
is the next saving.
