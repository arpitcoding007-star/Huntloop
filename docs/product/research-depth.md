# Research depth, the sorted list and campaign messages

How Huntloop decides which companies are worth an AI read, and how a plain
request ("seafood suppliers in Delhi") is served without one. Decided and built
in December 2026.

## The decision: one engine, one dial

Three separate systems for simple, medium and deep discovery were considered
and rejected. They would share everything except one number: how many of the
companies found a model then reads. So there is one path, and the depth sets
that number.

| Depth | Read by AI each day, unasked | For |
|---|---|---|
| The list | 0 | A long, simple list |
| The best few | 10 | A profile that asks about needs or events |
| In depth | 40 | A short list of large accounts |

Every depth finds companies, removes duplicates, checks the not-a-fit list and
sorts by fit. A person can have any company read at any depth, 25 at a time,
with the cost shown first. The plan's monthly AI limit applies on top.

**The default is a suggestion made by rule** (`recommendDepth`): list only when
the profile says just what a company does, where it is and how big it is; in
depth when it wants companies of 1,000 people or more with a particular need;
best few otherwise. An admin can choose another under Searches & sources. The
choice is `organizations.settings.engine.depth`.

## Sorting by fit

`packages/db/src/fit.ts` compares what is on file with the profile: no model,
no request, no cost.

- **Looks right:** what it does matches, and nothing conflicts.
- **Might fit:** the file doesn't say, or says it in other words. A profile's
  "AI infrastructure" and a listing's "agent orchestration" may be the same.
- **Doesn't fit:** on the not-a-fit list, in another country, or more than
  twice too large or too small. Never read without being asked, always listed
  in the download with the reason.

It is not an opportunity score. It knows nothing about need or timing, so it
never writes to `opportunity_scores` and never calls a company hot.

## Internal first

Before a search pays for another page:

1. Companies already in the workspace with no verdict for this profile are
   sorted. That includes ones found or imported for another project.
2. If five days of reading are already waiting, nothing is bought.
3. Otherwise the search carries on from the page it stopped at. Once every
   match has been read it rests for a week.

## Messages

| | AI runs | Where |
|---|---|---|
| One message for the campaign | 0 | The step's own words, with variables |
| A version for an industry | 0 | Up to ten on a step, first match wins |
| A message for each company | 1 per message | AI writes from the evidence |

A variable with nothing on file and no fallback stops that one message and says
what is missing. Approval, suppression, sending limits and the last check
before sending are the same for all three.

## Measured

`npm run measure:discovery -w @huntloop/jobs` runs the real schema, queue and
handlers with a stand-in data provider and a stand-in model. 1,000 companies at
the provider, a third of them off target. Counts are exact. Dollars are the
counts times estimated prices: 40 cents a research run, 24 cents a verdict,
2 cents a data credit.

| | Before | After |
|---|---|---|
| Companies found after 8 days, list only | 25 | 1,000 |
| AI runs for that list | 50 | 0 |
| Estimated cost for that list | $17 | $0.80 |
| AI reads spent on off-target companies | 36% | 0% (best few) |
| Estimated cost of one on-target verdict | $1.07 | $0.71 (best few) |
| Importing 200 companies, first day | 400 AI runs, $134 | 20 AI runs, $7 |

What this does not show: how good real verdicts are, real token counts, or how
well a live provider's listings describe companies. None of it has run against
a live model or vendor.

## Considered and left out

| Idea | Why |
|---|---|
| A vector database or knowledge graph | Nothing here needs one yet. Rules sort 10,000 companies in one request |
| Searching the shared company record first | It is empty until ingest is switched on, and its search is closed to the engine. Worth doing once it holds data, with a small migration |
| Sharing one workspace's bought listings with another | The providers' terms are read as not allowing it (`licence.ts`) |
| A local-business provider | Google's terms don't allow a stored list built from its Places data. Open map data is the route to test |
| Spreading the plan's AI limit over the month | It would delay a new customer's first results. The limit is shown instead |
