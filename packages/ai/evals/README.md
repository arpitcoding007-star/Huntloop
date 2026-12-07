# AI evaluations

Measures what an AI task actually produces against the real model, so the first
live run (and every prompt or model change after it) is a number with
transcripts behind it rather than an impression. Built from the Claude API
skill's eval guide: one task per eval, cases a person has read, programmatic
checks first, a judge only where judgement is needed.

## `personalize-message/`: the email drafts

| File | What it is |
|---|---|
| `cases.ts` | 20 synthesized cases across nine kinds (rich, thin, inference-only, unknowns on file, competitors, follow-ups, house style, an injected instruction, an Exchange-origin refusal). `cases.md` shows them all; regenerate it with `node --experimental-strip-types packages/ai/evals/personalize-message/cases-md.ts` |
| `flow.ts` | Runs a case through the real `runTask(personalizeMessage, …)` and grades it |
| `run-eval.mjs` | The runner, copied from the skill's scaffold: resume, jittered backoff, a per-case time ceiling, a served-model check, an `errors.jsonl` sidecar, and a harness approval gate for paid runs |
| `selftest.ts` | In `npm test`: a correct draft scores 100%, an empty one 0%, a transport failure is filed not scored, a re-run repeats nothing. No API call |
| `judge-check.ts` | Checks the live judge on three known-bad drafts and one good one before its scores are trusted (~4 Sonnet calls) |

**Grades** (`_state.json` declares them; the first is the headline):

| Metric | Meaning |
|---|---|
| `sendable` | Accepted by the task, clean through the send gate, house rules kept, and judged grounded. For the Exchange case: refused before any call |
| `accepted` | The task's own validation took the model's answer (no banned phrase, valid citations, length, competitor rule) |
| `gate_clean` | `checkContent` from `packages/jobs/src/gate.ts` finds nothing |
| `grounded` | Claude Sonnet 5.5 judge: every specific claim about the recipient is supported by evidence the draft cites; inference worded as inference; "recent" fits the date |
| `case_rules` | The case's own house-style checks, where it has any |
| `refused` | The model declined (lower is better) |

Also recorded per case: model, tokens, latency, words, citations.

## Running it

Free, no API call:

```bash
node --experimental-strip-types packages/ai/evals/personalize-message/selftest.ts
npm run eval:drafts -- --dry oracle --flow /tmp/hl-eval   # or --dry null, --dry error
```

Live (spends money; needs `ANTHROPIC_API_KEY`):

```bash
node --experimental-strip-types packages/ai/evals/personalize-message/judge-check.ts --live   # trust the judge first
npm run eval:drafts -- --live --limit 3 --approve-harness                                     # pilot, and record the harness
npm run eval:drafts -- --live --reps 2                                                        # the baseline
```

Output goes to `.claude/hillclimb/personalize-message/baseline/` (`results.jsonl`,
`traces/`, `errors.jsonl`). Build the report with the Claude API skill's
`shared/evals/report/build-report-lite.mjs` (or the full viewer, where installed)
pointed at `.claude/hillclimb/personalize-message/`.

The pilot's measured tokens are what the cost of a full run should be quoted
from, not a guess. With 20 cases and two reps the noise floor on a pass rate is
roughly ±16 points (`1/sqrt(n·reps)`), so a change smaller than that cannot be
told apart from chance; add cases or reps before acting on one.

## `qualify-opportunity/`: which model should decide a lead's priority

Qualification runs on Opus at high effort today. This evaluation measures
whether a cheaper route reaches the same verdicts, before any route changes.

| File | What it is |
|---|---|
| `cases.ts` | 24 fictional `.example` companies against four seller profiles (wallet hardware, edge compute, SOC 2 tooling, a small-agency CRM): clear hot and warm, absolute exclusions, a strong trigger on a poor fit, thin evidence, a stale trigger, an injected instruction, inference only, conflicting evidence. Each carries all its evidence, so the cases test judgement over facts already read, as qualification will run on the shared record. `cases.md` shows them all; regenerate it with `node --experimental-strip-types packages/ai/evals/qualify-opportunity/cases-md.ts` |
| `flow.ts` | Runs a case through the real `runTask(qualifyOpportunity, …)`, changing only the model, the effort and whether the model may fetch (off by default), and grades it |
| `run-eval.mjs` | The same runner scaffold as the drafts eval, with `--effort` and `--fetch`. On a baseline run each verdict is frozen under `baseline/ref/` |
| `selftest.ts` | In `npm test`: the best verdicts score 100%, a variant is compared with the frozen baseline, an empty answer scores 0%, a transport failure is filed not scored, a re-run repeats nothing. No API call |

**Grades** (the first is the headline):

| Metric | Meaning |
|---|---|
| `band_ok` | The priority is one the case accepts |
| `exact` | The priority is the case's best answer |
| `accepted` | The task's own validation took the answer (coherent priority, all eight dimensions, valid claims) |
| `unknowns_kept` | Dimensions the evidence says nothing about came back `unknown`, not a number (only on cases that name some) |
| `citations_clean` | No fact was demoted for citing a page that was not read, and every quote appears in the evidence for its URL |
| `agrees_with_baseline` | Variants only: the same priority as the frozen production-route verdict. This is the routing question |
| `refused` | The model declined (lower is better) |

Also recorded per case: model, tokens, latency, priority, score, facts kept, unknown dimensions.

Free, no API call:

```bash
node --experimental-strip-types packages/ai/evals/qualify-opportunity/selftest.ts
npm run eval:qualify -- --dry oracle --flow /tmp/hl-qualify   # or --dry null, --dry error
```

Live (spends money; needs `ANTHROPIC_API_KEY`):

```bash
npm run eval:qualify -- --live --limit 3 --approve-harness                          # pilot on the production route
npm run eval:qualify -- --live --reps 2                                             # the baseline, frozen as the reference
npm run eval:qualify -- --live --variant v1 --model claude-sonnet-5-5 --effort low  # a cheaper route against it
npm run eval:qualify -- --live --variant v2 --model claude-haiku-5-5               # and a cheaper one still
```

A route is worth switching only if its `band_ok` holds and `agrees_with_baseline`
stays high on the hot and exclusion cases, where a wrong verdict costs most.
With 24 cases and two reps the noise floor is about ±14 points.
