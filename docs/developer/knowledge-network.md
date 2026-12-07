# Knowledge Network: the shared record

Plan P2–P3, first cut. Migrations `0103_knowledge_network_core.sql` and
`0104_kn_documents_channels.sql`, ingest code in `packages/jobs/src/ingest/`.
0103 is applied in production; 0104 is not yet. The record is off at runtime
until `HUNTLOOP_KN_INGEST=on`.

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
| An unchanged page is not parsed again | `kn_note_document` compares section hashes (JSON-LD, meta, footer text, mailto links); a 304 or equal hashes re-date the facts, channels and entity instead |
| A registry number belongs to one company | live (scheme, value) is unique; `kn_add_identifier` answers `conflict` rather than moving it, for the resolver to decide; database test `kn-channels-0104.ts` |
| Company addresses only, never a person's | `kn_record_channel` keeps an email only when its local part is a role word (`kn_role_purpose`), it is at the company's own domain, and it is not tombstoned; the parser drops anything else before a write |
| A removed company keeps no channels | trigger `kn_entities_retire_channels` retires them when the entity leaves `active` |

## What is read, and what is not

The ingest job makes at most four polite fetches per domain, robots.txt first,
and one conditional request when nothing changed:

- the homepage, asked with its last ETag / Last-Modified. It gives the JSON-LD
  organisation node, the meta description, registry and tax numbers and role
  addresses. Its section hashes decide whether anything is parsed at all;
- `/.well-known/security.txt`;
- the best contact page the homepage links to, for more numbers, role addresses
  and a contact form.

What the parsers take (`parse.ts`, no model):

- registry and tax numbers: UK company number (needs a UK word nearby), GB and
  EU VAT (per-country formats), Indian CIN and GSTIN, LEI (check digits must
  pass), DUNS from JSON-LD. Each keeps about 120 characters of the words around it;
- role addresses (`sales@`, `info@`, `support@`, `partners@` …) at the
  company's domain or a subdomain, including Cloudflare-obfuscated ones. The
  purpose (sales, support, careers …) is set in SQL from the local part;
- `org.site_status`: `live`, `parked` (for-sale and parking-service pages) or
  `redirect` (the homepage lands on another domain). Parked and redirect are
  recorded only on a company the record already holds; no entity is created
  for a dead end.

No model runs and no paid provider is called. Phone numbers, personal email
addresses and people's names are not collected.

## Flow

1. `profile_company` (a workspace profiling a company with a domain) reads
   the homepage, pricing and contact pages for its own detectors, then hands
   those pages to `shareSiteRead`, so the site is not fetched twice. Only when
   no markup is available (a cached read) does it call `requestSharedRead`,
   which does nothing if the homepage was read within 24 hours
   (`kn_read_due`), and otherwise queues `domain:<d>` in `kn_ingest_jobs`,
   coalesced, scheduling `kn_ingest` at most once a minute per workspace.
2. `kn_ingest` leases up to five open jobs. For each, `ingestDomain` makes a
   conditional request for the homepage, notes the document, and parses and
   writes only when a section changed. The job result counts `done`,
   `unchanged`, `skipped` and `failed`.
3. `kn_current_facts` (view) gives the latest fact per attribute that is
   neither superseded nor expired, with freshness: fresh, ageing or stale,
   from the attribute's refresh period.

## Not built yet

The rest of plan P2–P3, in rough order:

- categories and per-category attributes (P2-2);
- claims and owner verification (P2-5);
- the trigram resolver and merge/unmerge (P3-4);
- open-data seeding (P3-6, costs money and needs approval);
- the refresh scheduler (P3-7);
- the company page showing shared facts beside tenant data (P3-8);
- a search screen.
- a `dead` site status (needs repeated failures over days, not one timeout).
