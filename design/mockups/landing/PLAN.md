# Landing page rebuild: build plan

Owner request (8 December 2026): rebuild the home page at `/` to match the approved mockup. It should feel
minimal, with free space and a story, and much less text than today. No illustrations: every section is told
by one real piece of the product.

This plan stands on its own. You do not need the conversation that produced it.

---

## 0. Read first

| What | Where |
|---|---|
| The approved mockup, dark and light | `design/mockups/landing/landing-v3-dark.png`, `landing-v3-light.png` |
| The script that renders it (exact copy, sizes and colours) | `design/mockups/landing/landing-v3.mjs` (`node design/mockups/landing/landing-v3.mjs` from the repo root) |
| The visual rules: layers, the five clickable forms, meaning colours | `design/interaction-and-depth/SPEC.md` |
| The current page | `apps/web/app/(marketing)/page.tsx` → `_home-v2/HomeV2.tsx` |
| Header, footer and nav sections | `apps/web/app/(marketing)/_site/SiteChrome.tsx` |
| Tokens | `packages/ui/src/tokens.css` (`--hl-*`) |

The mockup script is the source of truth for copy and proportions. Where it and this plan disagree, this
plan wins, because it records decisions made after the render.

## 1. Rules that apply throughout

- **Work directly on `main`.** No branches or PRs. Commit, push, and then check CI and the follow-on workflows.
  Run `npm run test:e2e:live` before pushing. The pre-push list does not include it.
- **The repository is public.** Keep commercial detail high-level. Write no prices.
- **No invented results.** Never say "3× more replies" or "teams cut X". Every number or lesson on the page
  is an example and must be labelled as one (see §3.5).
- **Design taste:**
  - No pills: a status is a dot and a word, and a tag is a small rounded rectangle.
  - No divider lines between rows. Separation comes from layers and space.
  - Light mode must be as legible as dark.
  - Blue means "you can press this", plus the one feedback path in the loop.
  - Edges align.
- **One screen per section** (owner, 6 December). Every section below the hero must fit inside
  `100svh − 56px` at 1440×900, and the scroll snaps between sections (`_home-v2/snap.css`,
  `SnapStage.tsx`). Keep the snapping and make the new sections fit it.
- **Accessibility.** Everything must pass axe (`e2e/a11y.spec.ts` checks `/` in both themes). Body text needs
  4.5:1 contrast, the focus ring must always be visible, and nothing may rely on colour alone.
- **Reduced motion.** With `prefers-reduced-motion`, nothing moves and everything is visible at once.

## 2. What stays, what goes

| Today (`HomeV2.tsx`) | Decision |
|---|---|
| `SiteHeader` | **Keep.** Change the nav (§4). |
| `TourHero` + `ProductTour` (the hero and its self-playing product window) | **Keep exactly as it is.** The owner said "use the hero section which we have currently". Do not edit `TourHero.tsx`, `ProductTour.tsx` or `tour.css`, except for the score colour already shipped in `5fb693a`. |
| `Problem` (`#problem`, the `Sieve` list) | **Replace** with Funnel (§3.1). Keep the id `#problem`. |
| `HowItWorks` (`#how`, the `Bento` seven-stage loop) | **Replace** with Learning loop (§3.4). Keep the id `#how`. |
| `Why` (`#features`, the interactive tiles) | **Replace** with Proof (§3.2), Approval (§3.3) and Everything (§3.5). Everything takes the id `#features`. |
| `ForWhom` (`#for`) | **Remove from the home page.** The `/for` and `/for/[useCase]` pages stay and stay in the footer. |
| `Compare` (`#compare`) | **Remove from the home page.** `/compare` pages stay in the footer. |
| `Faq` (`#faq`, "Fair questions.") | **Keep, unchanged.** It feeds the `FAQPage` JSON-LD, and the `SEO-MACHINE` check in `scripts/audit.mjs` fails without `homeStructuredData(siteUrl().toString(), helpItems(`. |
| `Closing` | **Keep its words; restyle** to §3.6. |
| `SiteFooter`, `SnapStage`, JSON-LD | **Keep.** |

Do not delete files that other pages import. `_home/Bento.tsx`, `Tiles.tsx`, `Help.tsx` and `help-items.ts`
are used elsewhere: grep before you delete anything. Remove only code nothing imports any more, and say what
you removed in the commit.

## 3. The new sections, in order

Each section is a **slab**: a rounded panel on the page canvas, radius 28px, 12px apart. Use `--hl-slab`
on `--hl-canvas` with `--hl-shadow-slab`. Content sits 96px in from the slab's edges on desktop and 20px
on phones. Cards inside use `--hl-surface` with `--hl-shadow-card`, radius 20px. Items inside a card use
`--hl-well`, radius 14px.

Type:
- Section heading: 52px desktop, weight 500, letter-spacing −0.035em, line-height 1.06. 34px on phones.
- Lead: 19px, `--hl-text-muted`, max 520px wide.

There are **no "01, 02" step numbers anywhere**.

Meaning colours come from tokens, never raw hex:

| Meaning | Token |
|---|---|
| Hot / issue | `--hl-danger-text` (or `--hl-priority-hot`) |
| Warm / test | `--hl-warning-text` |
| Watch | `--hl-watch-text` |
| Fact / positive / 70+ | `--hl-success-text` |
| Inference | `--hl-ai-text` |
| Clickable / feedback | `--hl-brand-vivid` (fills) and `--hl-brand-text` (words) |

### 3.1 Funnel (`#problem`)

- **Heading:** "From everyone / to the few with a reason." (line break after "everyone").
- **Picture:** three columns, about 1.6 : 1 : 0.8 wide, bottom-aligned, each a dot grid with a big number
  under it.
  1. 1,000 dots, 5px with 4px gaps, 50 per row, in `--hl-text-decor`. "1,000" / "companies in your market".
  2. 80 dots in `--hl-text-muted`, 16 per row. "80" / "fit what you sell".
  3. 6 dots of 14px in a 3 × 2 grid, coloured Hot, Hot, Warm, Warm, Watch, Warm. "6" / "have a reason this week".
- **Numbers:** 96px, weight 300, tabular. Captions are 15px muted.
- The dots are decoration: `aria-hidden`. The numbers and captions carry the meaning.
- **Motion** (optional, off under reduced motion): when the section enters, the 1,000 grid fades from 100% to
  40%, the 80 dots fade in, then the 6.

### 3.2 Proof (`#proof`)

- **Layout:** a two-column grid, 420px copy and the rest for the card, 96px gap, vertically centred.
- **Copy:**
  - Heading: "Every reason / comes with proof."
  - Lead: "A fact has a source. A guess says it is one."
- **Card** (a static replica of the product's why-now card):
  - Eyebrow: Hot dot + "Hot · Halden Health".
  - Title: "Hiring its first Head of Finance" (26px).
  - Body: "Month-end still runs on spreadsheets, and the new hire will be asked to fix it.", followed by the
    violet dot and word "Inference".
  - Two well rows, each with "● Fact", its source, and an external-link icon:
    - "First finance hire, posted" · "Careers page · 3 days ago"
    - "Month-end on spreadsheets" · "Job post, line 14"
- Build it from `ClaimBadge` (dot and word, already restyled) and plain markup. It is not interactive, so it has
  no hover and no pointer.

### 3.3 Approval (`#approve`)

- **Layout:** the same as §3.2.
- **Copy:**
  - Heading: "Nothing goes out / without you."
  - Lead: "The first message is written from the evidence. You decide."
- **Card** (a static replica of a draft):
  - Eyebrow: "To Maya Chen, Head of Finance · Halden Health".
  - Subject: "Your month-end".
  - Body: "Hi Maya, congratulations on the new role. The job post mentioned month-end runs on spreadsheets. If
    fixing that is on your list, I would be glad to show you how we handle it, in fifteen minutes."
  - Buttons: **Approve and send** (primary look) and **Edit** (quiet look).
  - Right-aligned: violet dot + "Written from 2 facts".
- The buttons are a **picture of buttons**. Render them as `<span>`s inside an `aria-hidden` group, or as
  disabled visuals, so nobody tabs to a button that does nothing. The page's real call to action stays the
  header and closing "Create a workspace".

### 3.4 Learning loop (`#how`): the centrepiece

Built after the owner's reference image, in this design language: no glow, no gradients, no neon.

- **Copy:**
  - Heading: "A loop that learns / from every outcome."
  - Lead: "Every reply, bounce and silence changes what Huntloop does next."
- **Layout, desktop (1024px and up):** two columns: the flow diagram (820px) and a 40px gap, then "What it
  learned this month" filling the rest.

**Flow diagram** (`loopFlow()` in the mockup script has exact coordinates):

1. **Label row:** **Forward**, then muted "Find, reach and hear back from the right people."
2. **Forward row:** six cards in one row, each 124 × 124 with radius 16. Each has a 34px icon tile in
   `--hl-well`, a name (16px, weight 500) and a muted count:

   | Stage | Count | lucide icon |
   |---|---|---|
   | Discover | 312 new | `Search` |
   | Research | 267 read | `Layers` |
   | Qualify | 84 fit | `Filter` |
   | Find people | 186 contacts | `Users` |
   | Reach out | 92 sent | `Send` |
   | Track | 28 replies | `BarChart3` |

   Small muted chevron arrows sit between the cards.
3. **Outcomes in:** muted 1.6px lines drop from under Reach out and Track and join in a rounded U. One line
   runs down from its middle into the engine card, with an arrowhead. On the join sits a small tag: a down
   arrow and "Outcomes in". It has radius 9 (not a pill), the slab background and the card shadow.
4. **Learning engine card:** spans from under Research to the right edge, about 606 × 178. It is the only
   card with a 2px blue top edge (`inset 0 2px 0 var(--hl-brand-vivid)`).
   - A 46px blue tile with the white `Sparkles` icon.
   - "Learning engine" (21px) and "Turns every outcome into a better next decision." (14px, muted).
   - Four well tiles in a row, each a muted icon and a label: Patterns found, Rules updated, Scores adjusted,
     Drafts improved.
5. **Better decisions out:** blue lines, 2.4px with arrowheads, climb from the engine back to two stages.
   - To **Qualify**: straight up from the engine's top edge.
   - To **Discover**: left out of the engine's left side, then up.
   - The tag "↑ Better decisions out" sits on the Discover line, level with "Outcomes in", in
     `--hl-brand-text`.
   - These two lines are the only blue lines on the page. They are what make it a loop.

Draw the connectors as one inline `<svg>` behind absolutely positioned cards, in a fixed-size box that
scales down with `transform: scale()` between 1024 and 1280px if needed. Give the `<svg>` `aria-hidden` and
add a visually hidden sentence: "Outcomes from Reach out and Track feed the learning engine, which improves
Discover and Qualify."

**What it learned this month** (a card on the right, 38px lower than the flow so its top meets the forward row):
- Title: "What it learned this month" (18px).
- Three well items. Each has a kind (dot and word, 12.5px, weight 600), the outcome (13px muted), a blue
  arrow and the change (15px, weight 500), and a status line with an icon:

  | Kind (tone) | Outcome | Change | Status (tone, icon) |
  |---|---|---|---|
  | Result (success) | Replies came from companies hiring a finance lead | Finance hires now rank higher | Tested against a held-back group, kept (success, `Check`) |
  | Issue (danger) | Two addresses bounced at one company | Addresses there are verified before sending | Rule added (success, `Check`) |
  | Test (warning) | Long first lines went unanswered | Shorter openings on half of new drafts | Testing, 2 weeks left (warning, `FlaskConical`) |

- **Footnote under the section,** 13px muted, required: "An example workspace. The numbers and lessons are
  illustrative."

**Phone (under 1024px):** no SVG.
- The forward row becomes a 2-column grid of the six cards (3 rows).
- Then a centred muted tag "↓ Outcomes in", then the engine card at full width, with its four tiles 2 × 2.
- Then a blue tag "↑ Better decisions out, to Discover and Qualify".
- Then the learned card at full width.

Every claim in this section must match something the product really does. Each item maps to a real feature:
held-back tests are Learn → Experiments, verification is the email-verification step, ranking is the scoring
rules, and drafts are the drafting prompts. If any of these is switched off in the live product, keep it as an
example but do not describe it as live.

### 3.5 Everything Huntloop does (`#features`)

- **Heading:** "Everything Huntloop does."
- **Picture:** a 3 × 2 grid of cards (1 column on phones, 2 on tablets). Each card has a group name (19px,
  weight 500) and a list of items, each with a green `Check` and 15px text:

| Group | Items |
|---|---|
| Find | Discover from your profile · Research any company from its website · Import a list · Watch the sources you choose · Saved views |
| Prove | A score with its working · Fact, inference or unknown on every claim · Evidence with its source and date · Why now, in one sentence |
| Reach | Decision makers at each account · Verified work emails · Drafts written from the evidence · Campaigns and follow-ups · Send from Gmail or Outlook |
| Work | Needs you, ranked for today · One inbox for replies · Pipeline board · Assignments across the team · Projects for each market |
| Learn | Learns from every reply · Changes tested against a held-back group · An assistant that knows your business |
| Trust | Nothing sends without your approval · Permissions you set one by one · Your data stays in your workspace · Introductions through the Exchange |

- Use real lists (`<ul>`). The checkmarks are `aria-hidden`.
- Before shipping, confirm each item against the code. If something is behind a flag that is off in
  production (for example the Exchange, `HUNTLOOP_EXCHANGE`), either drop it or mark it "soon" in muted text.
  `_home/live.ts` (`LIVE`) already records what is live; use it.

### 3.6 FAQ and Closing

- **FAQ (`#faq`):** unchanged, but put it in a slab like the others.
- **Closing:**
  - Heading, centred, 64px: "Someone needs what you sell / this week. Find them first."
  - Below it, `StartLink` ("Create a workspace", or "Open workspace" for a signed-in visitor) and a quiet
    "See it work" linking to `#how`.
  - Use the existing `CREATE` constant. Do not invent new call-to-action wording.

## 4. Header nav

`SiteChrome.tsx` `SECTIONS` becomes: How it works → `#how`, What it does → `#features`, FAQ → `#faq`. "Who
it's for" becomes a page link to `/for`. Keep the footer's use-case and compare links: they stop
`/for/*` and `/compare/*` from becoming orphan pages.

## 5. Files

- **New:** `_home-v2/Funnel.tsx`, `Proof.tsx`, `Approval.tsx`, `LearningLoop.tsx`, `Everything.tsx`, and
  one stylesheet, `_home-v2/v3.css`, using `--hl-*` variables only.
  - `_home-v2/Proof.tsx` already exists, under a different meaning. Check it, then rename or replace it.
  - Keep each section a server component unless it animates. Any animation is a small client wrapper.
- **Edit:** `HomeV2.tsx` (section list and order), `SiteChrome.tsx` (nav), and `snap.css` only if a new
  section needs a fit rule.
- **Copy:** keep every visible string in the component, not in a CMS. `apps/web/lib/machine-readable.ts` and
  `apps/web/app/llms.txt` describe the product. If their wording now contradicts the page, update them in the
  same commit.

## 6. Tests and checks

- **Rewrite in `e2e/home.spec.ts`:**
  - `each differentiator responds` and `the benefit on stage plays by itself…` test the removed `#features`
    tiles.
  - `the loop waits for a person, then closes` and `the loop walks itself to the approval…` test the removed
    `Bento` loop.
  - Replace them with tests that:
    - `#how` shows six forward stages, the Learning engine, and both tags;
    - `#features` lists six groups;
    - the footnote "illustrative" is present;
    - the Approval card has no focusable buttons.
  - Keep `pricing is on neither the page nor the nav`.
- **Keep passing:**
  - `e2e/home-tour.spec.ts` (the hero tour), `e2e/a11y.spec.ts` (`/` in light and dark),
    `e2e/routing.spec.ts`.
  - `npm run audit:site`, including `SEO-MACHINE`, `DS-03` (stacking must use `z-(--hl-z-*)`) and `DS-07/08`
    (colours from tokens).
- **Commands:**
  - `npx tsc -p apps/web --noEmit`
  - `npm run lint`
  - `npm test -w @huntloop/web`
  - `npm test -w @huntloop/ui`
  - `npx playwright test` (the CI browser suite; "the palette reopens empty…" is known to flake, so rerun it
    alone if it fails)
  - `npm run test:e2e:live`
- **By eye:**
  - Desktop 1440×900 and 1280×800, phone 390×844, each in dark and light.
  - Each section must fit one screen at 1440×900, with no sideways scroll at 390px.
  - Compare against `landing-v3-*.png`.
  - Start the server with `preview_start` (name `huntloop-demo`, port 3101); the page is at `/`.

## 7. Docs

- Add `CHANGELOG.md` under Unreleased → Changed, then run `node scripts/changelog-data.mjs`.
- Refresh the landing screenshots used by the brochure (`node brochure/shots.mjs`) if they show the home
  page, and rebuild the PDFs only if their images changed (`node brochure/build.mjs`).
- Add a short "as built" note to the end of this file listing anything that differs from the plan.

## 8. Order of work

1. Read §0 and render the mockup.
2. Build the sections in order, §3.1 to §3.6, checking each in the browser in both themes before the next.
3. Update the nav (§4) and remove the dead sections (§2).
4. Rewrite the tests (§6) and run every check.
5. Update the docs (§7), commit to `main` with the attribution line, push, and watch CI to green.

## 9. Done means

- [ ] `/` shows, in order: hero (unchanged), Funnel, Proof, Approval, Learning loop, Everything, FAQ, Closing.
- [ ] There are no step numbers, pills or illustrations on the page.
- [ ] Each section fits one screen at 1440×900, and snapping still works.
- [ ] The loop has both blue feedback paths, the two tags, the engine with four tiles, the learned card, and
  the "illustrative" footnote.
- [ ] Every item in Everything is true in production, or marked "soon".
- [ ] axe passes in both themes, keyboard focus is visible, and reduced motion is respected.
- [ ] Tests are rewritten, and all suites plus the site audit pass. CI is green after the push.
- [ ] The changelog is updated.

## 10. Open questions for the owner

Ask only if they block you. Otherwise use the default.

1. **"Who it's for" and "Compare" are no longer on the home page.** Default: they stay as their own pages,
   linked from the nav (`/for`) and the footer.
2. **The counts in the forward row** (312, 267, 84, 186, 92, 28) are examples. Default: keep them, under the
   "illustrative" footnote.

## 11. As built (9 Dec 2026)

Built on `main`. Where the owner changed the plan while it was being built:

- **The loop is the hero.** The self-playing tour and the separate loop section are gone; the hero is the
  headline over the loop (`LoopHero.tsx`, mockup `hero-options.mjs` option C). The learned card went with
  the loop section. The stages glow in turn, the engine glows while it learns and is outlined in blue all
  round, and the company card over Qualify shows the next company each time a decision lands there.
- **No slabs.** Every section sits on one solid ground (dark `#1c1c1c`, light `#f7f7f5`, where cards get a
  thin edge), still one screen each, still snapping.
- **The funnel moves.** A scan lights the market's dots, six hop into the fit grid, then fly to the last
  column; the second and third columns wait as ghosts until their dots arrive (`FunnelMotion.tsx`).
- **Who it connects** is a section of its own (`Connects.tsx`): B2B, teams, agencies, the Exchange (soon),
  B2C (not covered), and who sells with it. The footer was restyled to match, with no lines.
- **Shared tops.** In Proof and Approval the heading and the card share a top edge; the pair is centred.
- The nav's How it works goes to `#problem`; See it work in the hero does too, and the closing one goes
  back to the top. Tests: `e2e/home.spec.ts`, `e2e/home-screens.spec.ts` (was `home-tour.spec.ts`).
