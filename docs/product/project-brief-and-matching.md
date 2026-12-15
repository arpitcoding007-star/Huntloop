# The project brief, matches and meeting answers

How a project's context gets in, where it is kept, and what uses it. Decided
and built in December 2026.

## The audit: what existed, and what changed

| Asked for | Already there | What was done |
|---|---|---|
| Connect a website, read it automatically | `research_company`, used by onboarding and by the product form | The same task, told when the site is the customer's own, so it also reads offerings, value, positioning and proof. Connected from the project's brief |
| A conversation that fills the gaps | `intake_turn` (Exchange requests) | `brief_turn` shares its schema and checks. Short answers and confirmations use no model call |
| Remember what was said | `products`, and project-scoped `memories` through `resolveAiContext` | Both reused. No new table |
| Identify the profile | `draft_icp` | Reused on the saved brief. `challengeIcp` questions the result |
| Match people and companies | Discovery, `qualify_opportunity`, contact ranking | **Matches**, a ranked view over their results |
| Learn from results | `outcomes`, `analyze_performance`, experiments | The analysis now also reads whether each meeting was worth it |

The audit also found a gap: background scoring read memory without saying which
project it was for, and never saw the product's value, audience, positioning or
proof. `score_opportunity` now passes both, so a company is judged on the same
context whether a person or the engine asked.

## The brief

One form on Business knowledge (`/{org}/assistant/knowledge`), one brief per
project, nine topics (`packages/db/src/brief.ts`). Five are columns of the
project's first product. Four are project notes with the keys
`brief.other_side`, `brief.objective`, `brief.business_model` and
`brief.coming_up`; they also appear under Memory, and can be edited there.

Three ways fill the form, and only a person saves it:

1. **The website.** Each claim keeps its kind and source. An inference is
   marked as Huntloop's reading, and an unknown is never suggested.
2. **A few questions.** Required gaps first, then readings to confirm, then the
   rest; ten at most.
3. **A draft from the person's own assistant.** They copy a request, then paste
   the answer. It is read by its headings, with no model, so text in it is
   never followed as an instruction.

## Who reads it

| Reader | What it takes |
|---|---|
| Scoring (`qualify_opportunity`) | The offer and the notes. "Potential use case" must say what the company gets from a first conversation |
| Exchange match reasons (`explain_match`) | What each side gets |
| Source suggestions (`recommend_sources`) | The offer, beside the profile |
| Drafts and the assistant | The notes, through `resolveAiContext` |
| Matches | Plans and objective move companies up; "the other side gets" fills a gap |

## Matches

`/{org}/matches`, in Discover: at most ten companies in the current project
that nobody has contacted (`lib/data/matches.ts`, `lib/matches/rank.ts`). The
qualifier's score is the base. A fresh reason, a person to write to, an overlap
with the brief's plans and the record of meetings in that industry move it a
little, and each move is written on the card.

It is a view, not a second engine. It finds nothing, spends nothing and stores
nothing. "Not a match" is the opportunity page's own "Not a fit", so it teaches
the same loop.

## After a meeting

"Did it happen, and was it worth it?" is asked once per meeting, in Needs you
and on the opportunity (`packages/db/src/meeting-review.ts`): at once when a
person logged the meeting, after its date when they gave one, otherwise three
days after it was booked, and never later than 30 days. The answer is a note on
the timeline with a `meeting_review` payload. Matches reads it once an industry
has two clear answers. The weekly analysis reads it with its reason.

## Questions about the profile

`challengeIcp` (`packages/db/src/icp-challenge.ts`) says where a profile looks
broad (no market, any size, any region, no signal, no buyer) or early (large
companies with no proof, no known good customer, nothing for the other side).
Fixed rules, no model call. It never blocks a save.

## Not done, and why

| Idea | Reason |
|---|---|
| A connected assistant submits the brief itself | Needs a new tool in the assistant server, so a database migration. Pasting does the job until then |
| Exchange requests shown on Matches | Opening a request is logged for its buyer, so Matches links to them instead of opening them |
| A separate store for website scans | The product row already holds one |
| Rescanning the website on a schedule | It would spend without anyone asking. "Read it again" is one click |
