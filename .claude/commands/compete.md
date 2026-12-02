---
description: Study competitor or reference materials (screenshots, folders, URLs, notes), compare them with each other and with Huntloop as it really is, and write a prioritized product teardown — adopt, adapt, avoid, remove, experiment, invent — under strategy/competitors/
argument-hint: "[path | url | 'attached'] ... [--focus onboarding|activation|retention|pricing|ai|all] [--name <slug>]"
---

# Huntloop competitive teardown

Arguments: `$ARGUMENTS`

You are a product strategist, UX designer and growth marketer reviewing Huntloop, an AI-assisted B2B lead-discovery platform. Judge every finding against its north star:

> **Who should I pursue next, why are they a good fit, what evidence supports that, and what should I do about it?**

Core loop: **Discover → Qualify → Enrich → Prioritize → Reach Out → Track → Learn**

The goal is **not to copy anyone**. Use what others do to design a Huntloop experience that is clearly better, simpler and different.

This is **analysis, not implementation.** Don't edit application code, migrations, config or data. The only files you write are the report and the saved materials, under `strategy/competitors/<slug>/`.

---

## Inputs

Parse `$ARGUMENTS`:

- **Paths**: folders or files (images, PDFs, markdown, HTML exports). Read every file. Open every image and look at it. Don't guess from file names.
- **URLs**: public pages only. Read them with WebFetch or the built-in browser. Don't sign in anywhere, accept terms or submit forms.
- **`attached`**, or no path given: use the screenshots and text the user pasted in this conversation. If those images aren't on disk, say so and describe them in the report instead.
- **`--focus`**: which lens to weight most. The default is `all`. The rest of the report still runs, just shorter.
- **`--name`**: folder slug. Default: `<product>-<topic>-<yyyy-mm>`.

If a folder for this product already exists under `strategy/competitors/`, read it first and build on it. Don't start over.

---

## Rules

1. **Look at everything.** Every screen, every page, every note. If you skip a file, list it in the report and say why.
2. **Compare with the real Huntloop, not the docs.** Docs (`docs/product/*`, `README.md`, the encyclopedia) are claims. Check the claim in the code (`apps/web/app/**`, `packages/*`), and where you can, run the app (`/run`, or `preview_start` from `.claude/launch.json`). Mark each Huntloop statement:
   - `SEEN`: you watched it happen in the running app.
   - `CODE`: you traced it in the code, citing `path:line`.
   - `DOC`: you only have the docs' word for it.
3. **Facts and opinions stay separate.** "Apollo caps bulk selection at 25" is an observation. "That cap feels pushy" is a judgment. Label judgments as yours.
4. **No vague advice.** Every recommendation names the screen, flow or component it changes, what the user would see, and why that's better.
5. **Privacy.** Screenshots often show emails, names and tabs. Note it at the top of the report, and keep the report private. Never send these materials to an outside service.
6. **No brand copying.** Take patterns and mechanics. Never take names, wording, visuals or layouts wholesale.

---

## Phase 1: Read the materials

For each source, record:

- what it is (product, flow, date, plan level if visible)
- a screen-by-screen table in the order a user meets them: `# | screen | what happens | notable detail`
- exact numbers that matter (limits, prices, credits, counts, times)
- the copy that does real work (headlines, empty states, error and limit messages). Paraphrase it, and quote only a few words when the wording itself matters.

Save images into `strategy/competitors/<slug>/screens/` with ordered, descriptive names (`01-signup-modal.png`).

## Phase 2: Map Huntloop's equivalent

For the same journey, walk through what a new Huntloop user actually gets: signup, onboarding questions, first screen, first AI run, first result, first limit hit, upgrade path, return visit. Use the labels from Rule 2. Where Huntloop has no equivalent, write **missing**.

## Phase 3: Compare

Build one comparison table per lens. The rows are moments in the journey. The columns are each source plus Huntloop. Under each table, write who does it best and why.

Lenses:

- **Onboarding & first-run.** Steps to value, required vs. optional input, what is inferred vs. asked.
- **Time to value.** Minutes and clicks from signup to the first result worth acting on.
- **Personalization.** What the product knows about the user, where it learned that, and whether the user can see and correct it.
- **Usability & friction.** Dead ends, empty states, jargon, choices the user is forced to make.
- **Activation & feature discovery.** How the user learns what is possible. Checklists, prompts, nudges, rewards.
- **AI behaviour & trust.** Reasoning shown, evidence and sources, honesty about what isn't verified, asking before spending.
- **Monetization & limits.** How quotas show up, how upgrades are pitched, whether a limit feels fair or punishing.
- **Engagement & retention.** Reasons to come back: alerts, saved searches, learning, progress.
- **Differentiation.** What only this product does, and what Huntloop could own that no one else has.

Then list, for each source:

- **Strengths.** What it does better than Huntloop, with evidence.
- **Weaknesses.** Friction, pushiness, needless complexity, broken promises.
- **Unique features.**
- **What Huntloop does better.** Be honest. An empty list is a finding too.

## Phase 4: Five perspectives

Walk the journey once as each person below. Write 4–8 short bullets each on what they'd notice, love, hate and miss:

1. **First-time user.** Arrives cold, with 5 minutes and no patience.
2. **Experienced user.** Week 6 of daily use. Speed, control, bulk work, keyboard.
3. **Product strategist.** Positioning, moat, where the market is going.
4. **UX designer.** Clarity, hierarchy, states, accessibility, consistency.
5. **Growth marketer.** Activation rate, conversion points, virality, retention loops.

## Phase 5: Challenge assumptions

- List 5–10 assumptions built into Huntloop today (for example "users know their ICP", "more data is better", "onboarding needs questions"). For each, say whether the evidence supports it, weakens it or is silent.
- List blind spots: things none of the sources do, which may mean an opportunity or a trap.

## Phase 6: Recommendations

Sort every recommendation into exactly one bucket:

| Bucket | Meaning |
|---|---|
| **Implement now** | Clear win, low risk, fits the current architecture |
| **Improve** | Huntloop has it, but it's weaker than the best example |
| **Remove / simplify** | Adds friction or complexity without enough value |
| **Experiment** | Promising but uncertain. Run it as a test with a success metric |
| **Plan for later** | Valuable, but too big, or depends on something not built yet |
| **Avoid** | Seen elsewhere, deliberately not doing it, and why |

For each item, give:

- **What**: the change, in one sentence a developer could act on.
- **Where**: the route, component or package. Cite real paths you checked.
- **Why**: the evidence from Phases 1–5.
- **Adopt / adapt / combine / new**: is it borrowed as-is, reshaped, merged from several sources, or original?
- **Impact**: H / M / L, and which metric it moves (activation, time to value, conversion, retention, trust).
- **Effort**: S / M / L. Note any migration (migrations wait for the owner).
- **Confidence**: H / M / L.

Sort each bucket by impact ÷ effort.

## Phase 7: Beyond what exists

Propose **3–7 ideas that none of the sources have**. They should come out of Huntloop's own strengths (the evidence trail, the learning loop, provenance). For each: the user moment it changes, a rough sketch of what they'd see, why competitors can't easily copy it, and the smallest version worth building first.

---

## Output

Write `strategy/competitors/<slug>/README.md` with these sections:

1. Header: date, sources, focus, and the privacy note
2. **Summary.** The 5 things that matter most, one line each
3. Screen-by-screen tables (Phase 1)
4. Huntloop today (Phase 2)
5. Comparison by lens (Phase 3)
6. Five perspectives (Phase 4)
7. Assumptions and blind spots (Phase 5)
8. Recommendations by bucket (Phase 6)
9. New ideas (Phase 7)
10. **Top 5 next actions.** Ordered, each one ready to hand to `/complete-project` or `/master-loop`
11. Open questions only the owner can answer

Plain language, short sentences, tables where they help. Every claim about Huntloop carries its `SEEN` / `CODE` / `DOC` label.

When done, tell the user, in under 15 lines: where the report is, the top 5 actions, and anything you couldn't read or verify. Don't commit unless asked.
