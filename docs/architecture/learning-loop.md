---
description: How Huntloop learns from outcomes, tests every change it learns, and feeds the result into the next round. The eight stages, the statistics, the guardrails, and what is implemented, validated and planned.
---

# The learning loop

Most sales tools that "learn" either retrain a model you cannot inspect or
change their own behaviour and never check whether the change helped. Huntloop
does neither. It treats every change it learns as a **hypothesis**: the change
has a prediction, it is tested against a held-back group, a statistical
verdict decides whether it is kept, and that verdict is the input to the next
round. The loop improves because it remembers what failed as well as what
worked.

This page is the reference for that loop. The code is the authority where the
two disagree.

## Status at a glance

| Capability | State | Where |
|---|---|---|
| Versioned scores (model, prompt, ICP and rule-set version, and every rule applied) | Implemented, tested | `opportunity_scores` (0016, 0003); `score_opportunity` |
| Outcomes linked to the score that preceded them | Implemented, tested | `outcomes.score_id` |
| Human feedback captured (overrides, ratings, draft edits, rejections and reasons) | Implemented, tested | `ai_decisions`, `preference_signals` (0044) |
| Weekly analysis that proposes findings with citations | Implemented, tested against a scripted model | `analyze_performance` |
| Findings ranked by expected value | Implemented, tested | `findingPriority` |
| Person approves or rejects each finding; nothing applies itself | Implemented, tested | Learn screen |
| Every approved rule or note becomes an experiment with a prediction | Implemented, tested | `learning_experiments` (0081) |
| Stable holdout and exposure tracking | Implemented, tested | `armFor`, `experiment_exposures` |
| Daily statistical verdict | Implemented, tested | `evaluate_experiments`, `judge` |
| Automatic revert of a change that hurts results | Implemented, tested | `evaluate_experiments` |
| Verdicts notify the owners and admins | Implemented, tested | `notify_experiment` |
| Keep or revert by a person; rollback of a kept change | Implemented, tested | Learn → Experiments |
| The ledger fed to the next analysis; failed and rejected ideas blocked | Implemented, tested | `loadLedger`, `isBlocked` |
| Guardrails: a change that raises bounces, unsubscribes or spam complaints is harmful whatever its primary result | Implemented, tested | `experiment_guardrails` (0082), `judgeGuardrail` |
| A hand-written rule put under test from Settings → Scoring; editing a rule under test ends its test | Implemented, tested | `testRuleAction`, `experiments_follow_rule` (0082) |
| Learned writing habits tested, pooled across everyone who has them; a failed habit is never relearned | Implemented, tested | `subject_type = 'habit'` (0082), `ensureHabitExperiments` |
| A kept habit checked person by person; anyone it clearly hurts has their own copy paused and is told | Implemented, tested | `experiment_counts_by_user`, `experiment_habit_exception` (0082) |
| Weekly check that scores still predict replies, with an alert on drift | Implemented, tested | `check_score_drift`, `score_health` (0082), `judgeDrift` |
| The same check flags scores that shift up or down as a whole while replies do not follow | Implemented, tested | `judgeLevel` (0082) |
| Old "not enough data yet" checks pruned once a newer check exists | Implemented, tested | `check_score_drift` |
| Workspace settings for holdout, sample size, windows, concurrency, auto-revert, guardrails, habit tests, drift checks | Implemented, tested | `settings.learning` |
| The whole loop end to end through the real handlers | Validated in simulation (`npm run test:simulation`) | `packages/jobs/scripts/simulate.ts` |
| The loop on real customer data | **Not yet.** Production runs no engine and has no AI key | See [Status](../status/README.md) |

"Validated" here means proven against a real migrated database with real row
security, the real job handlers and synthetic outcomes. Nothing on this page
has been observed on a live customer's data.

## The eight stages

```
 1 Collect ──► 2 Evaluate ──► 3 Find patterns ──► 4 Prioritise
     ▲                                                 │
     │                                                 ▼
 8 Feed forward ◄── 7 Retain ◄── 6 Validate ◄── 5 Implement
```

### 1. Collect: every result tagged with what produced it

A result is only useful if it can be traced to the configuration in force when
it happened. Every score row records:

* `model_score`, the qualifier's own number, and `score` after rules;
* `prompt_version`, `model_version`, `icp_version_id`, and `rules_version`
  (a hash of the live rule set);
* `rule_trace`: each rule that matched, its effect, and since 0081 the
  experiment it is under and whether it was **held out** for this company.

Results (`outcomes`: reply, positive, meeting, proposal, won, lost,
disqualified, with a reason category and competitor) link back to the score
that preceded them. A meeting also carries what the person said about it
afterwards (held, worth it, why), a `meeting_review` note on `activities`: see
[the project brief and matches](../product/project-brief-and-matching.md). Human feedback is recorded where it happens: priority
overrides and ratings (`ai_decisions`), draft edits, redrafts, rejections and
their notes (`preference_signals`). Cost is in `ai_runs` and the provider
ledger. Drafts record which notes from memory they used
(`messages.applied_memory_ids`).

### 2. Evaluate

The weekly analysis assembles, for a 90-day window: outcomes joined to their
opportunity, source, priority, the qualifier's pre-rule score, trigger age,
industry and size; every human correction and rating; per-source yield
(companies found, opportunities, outcomes, wins, including sources that found
nothing); accepted competitors with losses to them; and accepted demand
themes. The Performance screen shows results by score dimension, source and
persona for people.

### 3. Find patterns

`analyze_performance` asks the model for patterns that connect something
Huntloop **decided** to something that then **happened**, under rules that are
enforced, not requested:

* every finding cites the records it rests on by id, and an id that was not in
  the input is refused;
* it states how many records support it and how many contradict it;
* below `MIN_LEARNING_SIGNALS` the run stops before spending anything;
* an empty result is a valid answer, and the prompt says so.

Finding kinds: source performance, scoring adjustment, style guidance, ICP
refinement, competitive positioning and product demand. Repeated score
overrides also produce rule suggestions on the Scoring screen.

### 4. Prioritise

Pending findings are ordered by `findingPriority`: confidence × log of
support × share of records that agree × how directly the kind changes
behaviour × whether it has something to apply. The reviewer's attention goes
to the finding most likely to matter first.

At most `maxConcurrent` changes (default 3) may be under test at once. A
fourth approval is refused with a reason, because two changes acting on the
same companies at once cannot be told apart.

### 5. Implement: versioned, reversible, approved

Approving a finding creates its proposal:

* a **scoring rule**, created inactive, so a second decision on the Scoring
  screen switches it on; or
* a **note in memory**, live at once.

Either way an **experiment** is created with the finding, a snapshot of the
change, a hypothesis, a metric and a predicted direction (`predictionFor`):

| Change | Design | Compares | Prediction |
|---|---|---|---|
| Rule that raises a segment (positive adjust, floor) | segment | held-back segment vs everyone else | converts better |
| Rule that lowers a segment (negative adjust, veto) | segment | held-back segment vs everyone else | converts worse |
| Writing note | A/B | drafts with it vs drafts without it | more replies |

Why a rule compares the held-back segment with everyone else, and not with the
treated segment: a boosted company is worked more, so it converts more
whatever the truth about the segment. Comparing treatment with control would
prove every boost by construction. The held-back arm is the segment scored
without the rule, so its conversion is the segment's own.

The experiment starts when its rule is switched on (a database trigger), and
it is closed as cancelled or reverted when the rule is switched off or deleted,
or when the note is paused. State cannot drift from reality.

### 6. Validate

**Assignment.** `armFor(experiment, unit)` hashes the experiment and the
company (FNV-1a, 0–99) and holds back the unit if the bucket is below
`holdoutPct` (default 20%). The same company is always in the same arm, and two
experiments assign independently. A held-out rule is still written to the
score's trace, marked `heldOut`, so anyone reading the score can see why it
did not apply.

**Exposure.** The first time a change could affect an opportunity, the engine
records its arm in `experiment_exposures`. First exposure wins.

**Measurement.** `experiment_counts` counts, per arm, exposures that have
**matured** (a full `observationDays`, default 30, has passed) and how many of
those reached the metric's outcome inside the window. Young exposures are
reported as pending, never counted as failures.

**Verdict.** `judge` runs a two-proportion z-test on the two compared arms,
with Wilson intervals for each rate and Newcombe's interval for the
difference:

* fewer than `minPerArm` (default 20) matured units in either arm → collecting,
  or **inconclusive** at the deadline;
* p below the threshold in the predicted direction → **supported**;
* p below the threshold against it → **harmful**;
* otherwise collecting, or **inconclusive** after `maxDays` (default 120).

The evaluator looks every day, and repeated looks at a 5% threshold find a
"significant" result far more than 5% of the time. So looks before the
deadline use a stricter threshold (`interimAlpha`, 1%), and only the final
look uses 5%.

**Action.** `evaluate_experiments` runs daily across workspaces. Supported and
inconclusive experiments wait for a person. A harmful one is reverted at once
(the rule switched off, or the note paused) unless the workspace turned
`autoRevert` off. Every verdict notifies the owners and admins and links to
Learn → Experiments.

**Guardrails (0082).** One metric can be gamed by accident. A writing note
that lifts replies by sounding pushier, or a rule that fills the queue with
addresses that bounce, could pass its test while it damages the sending
domain. So each day the evaluator also reads `experiment_guardrails`: per arm,
the matured units that were **contacted** inside the window, and how many of
those had a bounce, an unsubscribe or a spam complaint. `judgeGuardrail`
compares treatment with held-back for both designs (the question is what the
change does to the people it touches), one-sided, at the same threshold as the
primary metric on the same day, and only once the change has at least three
incidents of its own. A breach makes the verdict harmful whatever the primary
metric says, so it is reverted like any other harmful change and the notice
names the guardrail. Rates are per contacted unit, so an arm that is worked
less is not credited with fewer incidents for being ignored.

### Changes a person makes, and changes nobody approved (0082)

**A hand-written rule.** Any rule on Settings → Scoring can be put under test
with **Test it**. It is the same experiment a learned rule gets (`finding_id`
is null), counts towards `maxConcurrent`, runs at once if the rule is on and
waits for activation if not. Editing a rule's condition, effect, weight or
floor while it is under test cancels the test, because its exposures were
assigned under a rule that no longer exists; renaming it does not.

**Personal habits.** `learn_preferences` turns a person's own edits into
habits ("keep emails to about 60 words") and applies the low-risk ones at
once. One person rarely sends enough to test a habit alone, so a habit is
tested once per workspace, **pooled** across everyone it was learned for: the
experiment names the memory key (`subject_type = 'habit'`), and when anyone
with that habit drafts, the engine holds the habit back from a stable share of
opportunities. Only learned copies are held back; a habit a person stated in
their own words always applies. Because a habit was already applying before
its test, the engine decides it end to end: supported or inconclusive keeps it
and tells nobody; harmful pauses every learned copy (a database trigger, since
each copy is its owner's own row), tells those people, and stops the habit
being learned again for a year.

Pooled is not uniform. When the pool keeps a habit, each person's own
exposures (recorded with whose draft it was) are judged with the same test
and the same minimum per arm (`experiment_counts_by_user`). Anyone for whom
the habit is clearly harmful has their own copy paused and is told at their
Memory screen (`experiment_habit_exception`); everyone else keeps it, and the
ledger lists the exceptions. Habit tests do not count towards
`maxConcurrent` and are not fed to the workspace analysis: each is randomised
on its own and touches only its owners' drafts.

**Drift.** A rule can be right when it is tested and wrong a quarter later. A
daily job, `check_score_drift`, checks each workspace at most weekly:
`score_calibration` returns, per score, how many opportunities scored it and
how many reached a positive reply within the observation window (first score
only, matured only), and `judgeDrift` turns that into ranking quality (the
AUC: the chance a converter was scored above a non-converter) for the last 90
matured days and the 270 before. It reports **inverted** when recent ranking
is clearly below a coin toss, **drifted** when it is clearly worse than before
by at least 0.05, **miscalibrated** when the ranking holds but scores have
moved as a whole and replies did not follow (`judgeLevel`: at least ten
points more of opportunities scored 70 or above while those convert clearly
less often, or ten points fewer while the rest convert clearly more often; a
better market, where more score high and convert as well, is not flagged),
**healthy** otherwise, and **insufficient** below ten
converters and ten non-converters. Every check is kept in `score_health`; a
change into drifted or inverted notifies the owners and admins once, and the
next analysis is told first (`SCORE DRIFT: ...`) so it looks for what changed.
"Not enough data yet" checks older than eight days are deleted after each new
check, so a workspace with nothing scored keeps one such row, not one a week.
Drift never changes a score by itself.

### 7. Retain

`learning_experiments` is the ledger. It has no delete policy: what failed is
kept as carefully as what worked. Each row keeps the snapshot of the change,
the hypothesis, the latest measurement (per-arm counts, rates, interval,
p-value, days running) and the decision with who made it, or a null decider
when the guardrail did. Rejected findings stay in `learning_findings`.

### 8. Feed forward

The next analysis receives the ledger as lessons:

```
VALIDATED: "Boost fintech" (...). Evidence: 61.1% (11 of 18) against 18.8% (15 of 80), p = 0.0002. Build on it.
FAILED and reverted: "Penalise retail" (...). Evidence: ... Do not propose it or a near copy again.
INCONCLUSIVE: ... Propose it again only with clearly more support.
UNDER TEST now: ... Do not propose anything overlapping it.
REJECTED by a person: ... Do not propose it again.
```

The instruction is backed by code: `parse` drops any proposal whose rule name,
condition (compared with keys sorted and case ignored) or note matches a
rejected, failed, inconclusive or running entry. The model cannot talk its way
past it.

## Cadence

| When | What |
|---|---|
| Every score and every draft | Arms assigned, exposures recorded, traces written |
| Every action a person takes | Signals recorded; personal habits updated (`learn_preferences`) |
| Daily | `evaluate_experiments`: measure, check guardrails, judge, notify, revert what hurts |
| Weekly per workspace (daily sweep) | `check_score_drift`: do scores still predict replies? |
| Weekly | `analyze_performance`: new findings, informed by the ledger |
| On request | "Run an analysis" on the Learn screen |

## Guardrails

* Nothing learned applies itself. A person approves each finding; a rule needs
  a second decision to switch on.
* Every learned change is tested. There is no path from a finding to an
  untested rule on a database with 0081, and since 0082 the habits learned
  from people's edits are tested too. A rule a person wrote can be.
* A change that hurts is switched off automatically by default, and "hurts"
  includes raising bounces, unsubscribes or spam complaints.
* A habit that failed its test is not learned again.
* At most `maxConcurrent` tests at once.
* Exploration is built in: a suppressing rule never stops Huntloop from seeing
  the segment it suppresses, because its held-back share is still scored
  without it.
* Sending safety is untouched by learning: suppression lists, claim checks,
  send lanes and the kill switch apply to every message whatever any
  experiment says.
* Every decision is attributable: approvals, activations, keeps and reverts
  record who made them; the engine's own decisions record none.

## Settings

`organizations.settings.learning`, edited by owners and admins on Learn →
Experiments. Bounds match the table's own checks.

| Setting | Default | Range | Effect |
|---|---|---|---|
| `holdoutPct` | 20 | 5–50 | Share held back. Higher learns faster and costs more |
| `minPerArm` | 20 | 5–1000 | Matured units each arm needs before any verdict |
| `observationDays` | 30 | 7–180 | How long each unit is followed |
| `maxDays` | 120 | 14–365 | After this, no clear answer is inconclusive |
| `maxConcurrent` | 3 | 1–10 | Tests at once |
| `autoRevert` | true | | Switch off a change that hurts |
| `guardrails` | true | | Treat a rise in bounces, unsubscribes or complaints as hurting |
| `testHabits` | true | | Test the habits learned from people's edits |
| `driftAlerts` | true | | Check weekly whether scores still predict replies |

A running experiment keeps the terms it started with.

## Limits, stated plainly

* B2B volumes are small. With a 20% holdout and a 10% base rate, telling 10%
  from 20% takes on the order of a hundred matured opportunities in the
  held-back arm. Many workspaces will see "collecting" for weeks, and
  "inconclusive" is a common, honest result.
* The interim threshold is a conservative approximation, not a formal
  alpha-spending boundary.
* A segment comparison measures whether the segment converts differently, not
  why. A confounder that travels with the segment (a source, a season) can
  still mislead it; the analysis is given sources so it can see some of them.
* A per-person exception needs the same evidence as the pooled verdict:
  `minPerArm` matured drafts in each arm for that person. Most people will
  not reach it, so most exceptions that exist will go unseen; the ones found
  are well founded.
* Guardrails need sending volume: below `minPerArm` contacted units in each
  arm they say nothing, and the primary verdict stands alone.
* The level check reads one threshold (70) and two shapes of shift. A
  workspace whose scores sit mostly below or above 70 has little on one side
  to compare, and is checked on ranking alone.
* The guardrail and drift checks run only where the engine runs; on a
  deployment without it they are built and tested, not live.

## Code map

| Piece | File |
|---|---|
| Schema, triggers, counting, notifications | `packages/db/migrations/0081_learning_experiments.sql` |
| Habits, per-person counts and exceptions, guardrail counts, calibration, score checks, rule-edit cancel | `packages/db/migrations/0082_learning_guardrails_drift_habits.sql` |
| Assignment, statistics, verdict, priority, ledger lines | `packages/db/src/experiments.ts` |
| Holdout inside rule evaluation | `packages/db/src/rules.ts` (`applyRules`) |
| Exposures, note and habit holdout, habit tests, the daily evaluator with guardrails | `packages/jobs/src/experiments.ts` |
| The drift check | `packages/jobs/src/score-drift.ts` |
| Testing a rule from the Scoring screen | `apps/web/app/(app)/[org]/settings/scoring/actions.ts` (`testRuleAction`), `apps/web/lib/data/experiment-tests.ts` |
| Ledger loader | `packages/jobs/src/handlers/analyze-performance.ts` (`loadLedger`) |
| Ledger in the prompt; blocked proposals | `packages/ai/src/tasks/analyze-performance.ts` |
| Approval creates the experiment; keep, revert, settings | `apps/web/app/(app)/[org]/learn/actions.ts` |
| The screen | `apps/web/app/(app)/[org]/learn/ExperimentsPanel.tsx`, `ScoreHealthCard.tsx` |
| Tests | `packages/db/scripts/verify-experiments.ts`, `verify-migrations/learning-experiments-0081.ts`, `verify-migrations/learning-loop-0082.ts`, `packages/jobs/scripts/simulate.ts`, `packages/ai/scripts/verify-tasks.ts` |
