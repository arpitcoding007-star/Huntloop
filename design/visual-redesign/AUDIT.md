# Visual redesign: audit and result

31 December 2026. Brief: raise the visual polish of every screen and turn plain numbers into useful pictures, in
Huntloop's own language: neutral greys, one blue, squared corners, no pills, no divider lines. Reviewers also said the
text was too small to read comfortably.

## How it was looked at

`scripts/visual/` runs the whole product on this machine: the real schema in memory, stand-ins for the model and the
vendors, and an invented workspace with four months of history (210 companies, their outreach, answers, deals, model
runs and jobs), plus a second workspace on its first day.

```
node scripts/visual/serve.mjs                     # build and start
node scripts/visual/shots.mjs before --seed       # 73 screens, light and dark, desktop and phone
node scripts/visual/shots.mjs after               # the same screens, the same data
node scripts/visual/sheet.mjs out.png before,after desktop light dashboard,performance
node scripts/visual/try.mjs performance out.png '<playwright steps using page>' [phone] [dark] [viewer]
```

## What needed improving, by priority, and what happened

### 1. Hard to read (every screen)

| Found | Done |
|---|---|
| Working text at 13px, notes at 12, labels and table headers at 11 in tracked capitals | The ladder moved up about two pixels: 15, 13.5 and a floor of 13. Labels and headers are sentence case |
| Muted text at its lightest legal value, directly on the grey ground | One step darker in light, one lighter in dark |
| Fixed line heights and control heights set for the old sizes | Controls 36 and 32 (were 32 and 28), line heights follow the text |
| Card headings touched the first field under them | The gap from a heading to its content is 14 (was 8) |
| The public site mixed 12 to 14.5px text | The same step up |

### 2. Numbers with no history (dashboards)

| Screen | Found | Done |
|---|---|---|
| Performance | Seven counts, three rates and a table of percentages, nothing over time | Five figures with their lines against the period before; a day opens to its companies. Funnel with where it stood before, reply rates with their real range, how fast each week's companies answered, when answers arrive, score dimensions as a tinted table |
| AI spend | Four near-identical bar lists | Spend, runs, cache rate and failures over 7, 30 or 90 days, against the period before; two rings and two ranked lists |
| Home | "Why now" was mostly an empty card; what changed was three bare numbers and a tall list | What changed sits in that space, each figure with its last 14 days. Raw values such as `leadership_change` read as words |
| Outreach log | One line of text over a long table | Reach-outs per day by what came of them, with the total and the reply rate |
| Engine | A card for every failed job (fifteen for five causes) | One card for each cause, opening to its jobs; a week of finished work; one row per kind of job |
| Performance report | Tables only | Opens with the same five figures and lines, and prints |

### 3. Lists that hid the answer

| Screen | Done |
|---|---|
| Prospect demand | Themes ranked by the deals that raised them, with the deals lost and the value |
| Assignments | Who has what, on one scale, split by priority. The page named the workspace's address; it now names the workspace |
| Pipeline | Columns to scale for each stage with their value, in place of ten equal circles. Amounts carry a dollar sign |
| Usage | Each limit is a meter with its figure, in place of a 96px bar at the far edge |
| Settings overview, team roles, pricing | Plain text became cards. No wording changed |

### 4. States

| Found | Done |
|---|---|
| A dashboard loaded as six grey rows | Performance and AI spend load in the shape of their charts |
| Zero, unknown and "too few to say" could look alike | A gap or a dash for unknown, "too soon" for time that has not passed, a count in place of a rate under 10 |
| Question cards used three rows of buttons | One row |

## Left as it is, and why

* **Colours, fonts, corners, the shell and Loop.** The owner settled these in December; this work extends them.
* **Sign-in, onboarding and the home page's layout.** Only their text grew. The audit found no layout problem there.
* **Keeping the last figures when a refresh fails.** Huntloop's dashboards are drawn on the server when a page opens and
  never refresh by themselves, so there is no failed refresh to survive. A failed load says so and offers Try again.
* **Company logos.** Fetching them tells an outside service which companies are tracked, so initials stay until the
  owner decides.
* **Drill-down in AI spend and the engine.** The runs table and the job cards below the charts already list them.

## Checked

* Types, lint, the site audit, the production build and the bundle budget (207 kB of 275 kB).
* Unit tests of every package, with new ones for the charts, the days they are cut into and the totals they add up to.
* The browser suite on desktop and phone, including axe on every screen in light and dark, and the live suite against the
  real schema with row security on, as an owner and as a viewer.
* Every screen photographed at desktop, tablet and phone width, light and dark. The dashboards also as an admin, a
  member and a viewer: a viewer sees the charts and none of the edit, retry or assign controls.
* Chart colours with a validator, for contrast and colour blindness, on the card colour of both themes.

Two tests changed with the screens they describe: the AI spend figure is now a button, and the score table writes a rate
and its count on two lines.

## Before and after

The pictures numbered 1 to 10 in this folder. Before is the release of 28 December (v0.30.0); both use the same
invented workspace.
