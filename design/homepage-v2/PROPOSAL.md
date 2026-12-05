# Home page v2: proposal

> 5 Dec 2026 · Status: **live.** Approved by the owner and promoted to `/` the same day.
> The comparison routes (`/dev/home-*`) were removed on promotion; v1 is at commit c612183.
> 6 Dec 2026: the particle hero was replaced by the self-playing workspace tour (`_home-v2/TourHero.tsx`) and every section now fits one screen with scroll snapping (`_home-v2/snap.css`). `HeroParticles` was removed; §8 below records the side-by-side period.

## 1. What Huntloop has become

The current page sells "find companies with a reason". The product now does a
lot more than that, and the strongest parts aren't on the page:

| Capability | State | On the v1 page? |
|---|---|---|
| Why-now discovery: dated, sourced signals | Built (sources wait on keys) | Yes (problem, hero) |
| Evidence labelled fact / inference / unknown | Built | Barely: implied by "Research" |
| Eight-dimension scores that show their working, Unknown never zero | Built | Yes (Scores tile, Qualify stage) |
| Contacts ranked by persona, address confirmed | Built | Stage 4 only |
| Drafts that cite the evidence, six autonomy levels, your own mailbox | Built | Yes |
| Replies read and classified; Needs you; Pipeline | Built | Track stage only |
| **Learning that proves itself**: approved findings, 20% holdout, p-values, automatic revert, guardrails on bounces and complaints, weekly score-drift check | Built, simulated | Only as the last line of Learn |
| **Memory**: what it knows about your business, you wrote vs it concluded, and per-feature memory limits | Built | No |
| **Projects**: separate efforts (products, markets, clients) in one workspace | Built (waits on migration) | No |
| Prospect demand: replies grouped into themes | Built | Yes (Replies tile) |
| Huntloop on a phone (installable) | Built | No |
| Exchange: buyers by consent | Built, **switched off** | Yes, as one of five benefits |

**Positioning.** Huntloop isn't a lead list or an AI SDR. It's sales
intelligence you can check: it says who needs you and why now, shows the
evidence, waits for your yes, and proves what it learns.

**USPs, ranked:**
1. *Why now, with a source.* Every opportunity has a dated reason with a link.
2. *Intelligence you can check.* Fact, inference and unknown are never mixed up.
   Scores show their working.
3. *You stay in charge.* Nothing sends until you allow it, from your own mailbox.
4. *It gets better, and proves it.* Every learned change is tested against a
   held-back group, and it's reverted if it hurts.
5. *It knows your business.* Memory you can see, edit and limit. Projects keep
   separate efforts apart.

**Audiences** (from `/for/*`): founder-led sales, outbound teams, agencies,
account-based sellers.

## 2. Section by section

| # | v1 | Decision | v2 |
|---|---|---|---|
| 1 | Hero + particles | **Keep, sharpen** | Same headline (it's the brand line and the page title). New sub-line covers the whole loop, including learning. New three-dot proof line under the buttons. |
| 2 | Problem: the list that sorts itself | **Keep, re-word** | "A list has names. You need reasons." Same demo. |
| 3 | Features: pinned showcase (5 benefits) | **Redesign content, move to 4th** | "Intelligence you can check": five differentiators. Two new demos (Memory, Proof). Exchange and Edits drop out. |
| 4 | How it works: the seven-stage carousel | **Keep, move to 3rd** | Story before proof: see the product move, then see why to trust it. Same engine and scenes. New header copy. |
| 5 | — | **New** | "Built for how you sell": the four audiences, each with its own headline and opening screen. Links to the `/for/*` pages, which were only linked from the footer. |
| 6 | Compare (3 × 3 table) | **Improve** | "Why not a list?" A fourth column, *Gets better*, with the held-back-group test as the answer. |
| 7 | FAQ | **Keep** | Same component, same structured data. |
| 8 | Closing | **Keep shape, new line** | Mark draws in. "Someone needs what you sell this week. Find them first." |
| — | SnapToProblem (wheel hijack) | **Remove** | Hijacking the wheel fights trackpads and keyboard users. The hero now ends with the proof line, so a normal scroll lands well. Touch snapping stays (CSS). |

Eight sections, up from seven. Each one answers one question in order:
*What is it? → Why do I need it? → How does it work? → Why trust it? → Is it
for me? → Why not the alternative? → Questions? → Start.*

## 3. Exact copy

**Hero**
- H1: *Know who needs you before you reach out.*
- Sub: *Huntloop watches for the moment a company needs what you sell, shows
  you the evidence, drafts the first message for your approval, and gets
  better with every reply.*
- CTAs: **Create a workspace** (or *Open workspace* for a signed-in visitor) ·
  *See it work* → `#how`
- Proof line: ● Every claim sourced ● Every score explained ● Nothing sent without you

**2 · The problem**: "A list has names. You need reasons." *Most companies
that fit you have no reason to talk this month. Huntloop sets them aside and
keeps the ones with a dated, sourced reason.*

**3 · How it works**: "One company, from first clue to first reply." *Seven
stages, one loop. Follow Northwind from a job post to a reply, then watch the
next round start smarter. The last stage waits for you.*

**4 · Why Huntloop**: "Intelligence you can check." *Every number shows its
working, every send waits for you, and every change it learns is tested
before it's trusted.*
1. *Scores you can question.* Every score shows the facts it stands on. Take
   one away and see what the score still claims.
2. *Nothing goes out without you.* Six levels, from draft only to autonomous.
   A person approves every message until an owner or admin says otherwise.
3. *It remembers your business.* What you sell, who buys and what worked,
   each note marked as written by you or concluded by Huntloop. You decide
   how much each AI feature may use.
4. *Replies become direction.* Replies are grouped by what they ask for, so a
   pattern shows before you go looking for it.
5. *Learning it can prove.* Every change is tested against a held-back group
   and kept only if the data agrees. If it raises bounces or complaints, it's
   switched off by itself.

**5 · Who it's for**: "Built for how you sell." The tabs are the four use
cases, with copy read from `for/use-cases.ts`, so the two places can't drift
apart.

**6 · Compare**: "Why not a list?" *The difference is the reason, and what
happens after you send.*

**8 · Closing**: "Someone needs what you sell this week. Find them first."

## 4. Interactive demos

- **Memory (new).** A draft's opening line and the notes behind it. A
  four-step control, *Everything · This product · This conversation ·
  Nothing*, takes notes away and the draft gets plainer. Each note is marked
  *You wrote* or *Huntloop concluded*. Autoplay steps through the levels
  while the mouse rests on it, as every tile does.
- **Proof (new).** One experiment: *With the change* against *Held back
  (20%)*. Bars grow and counts tick up, then a verdict appears. A second
  experiment (a subject-line habit) raises bounces, so the guardrail reverts
  it. Press to switch between them. Shows the p-value and interval as text, so
  the claim is concrete.
- **Who it's for.** A tablist with arrow, Home and End keys. Changing tabs
  cross-fades the headline, and the three "fit" lines come in one after
  another, above *A starting profile* (segments, size, triggers, never a fit)
  from the same use-case data. Nothing changes until the visitor picks a tab.
- Everything else is the existing engines: particles, the list sort, the
  carousel, and Scores, Limit and Replies.

## 5. Motion

One shared spring and emphasis ease (`--hl-ease-emphasis`). New demos follow
the existing rules: they play only while hovered or on their turn, stop when
off screen, and pause (WCAG 2.2.2). Reduced motion shows final states with no
autoplay. No new libraries.

## 6. Responsive and theme

- **Desktop ≥ 900 px (and ≥ 600 px tall):** pinned showcase, five-tier
  carousel, side-by-side audience panel.
- **Tablet 700–899 px:** showcase turns into turns with segment bars, three-tier
  carousel, audience tabs above the panel.
- **Phone < 700 px:** one column, no frames except a demo's own window,
  audience tabs scroll sideways, the compare table stacks into labelled rows
  (existing `.cmp` behaviour).
- **Light and dark:** tokens only (`--hl-*`). Nothing hard-coded. Particles
  re-palette in place.

## 7. SEO, accessibility, performance

- Same `<title>`, description, canonical and JSON-LD (Organization,
  SoftwareApplication, FAQPage) when v2 is promoted. The v2 preview route is
  `noindex` and 404s in production.
- One `h1`, then one `h2` per section in order. Tablists use `role=tab` and
  roving tabindex. Every demo has a live caption (`polite` only after a hand
  touches it).
- No new dependencies. The particles still load after paint, so the headline
  stays the largest paint. New demos are client components inside the
  existing `_home` chunk.

## 8. How the two versions live side by side

- `app/(marketing)/page.tsx`: v1, **production**, untouched apart from
  reading `LIVE` from a shared module.
- `app/(marketing)/_home-v2/`: v2 sections and its two new demos only.
- Shared, not copied: `SiteChrome` (now takes optional `sections`),
  `HeroParticles`, `FindReasons`, `Bento` + scenes, `Help`, `ClosingMark`,
  `motion.ts`, and `Tiles`. `Tiles` now takes its items, so v1 passes its five
  and v2 passes its five. The demo panels are exported for reuse.
- `app/dev/home-v1`, `app/dev/home-v2`: the two pages as frameable routes
  (same-origin only), hidden in production.
- `app/dev/home-compare`: the comparison: side by side or one at a time, full
  screen; desktop, tablet or phone width; light, dark or system; reload and
  open in a new tab.

The comparison also syncs scrolling between the two pages (by proportion,
since they differ in length), keeps its settings in the address so a view can
be shared, and has keyboard shortcuts: 1 2 3 view, D T M width, L K S theme,
F full screen. The theme it sets is not saved.

**Fixed in v2 during review, still present in v1:** a demo's caption was
drawn in the section label's mono capitals at 14.5px, and the "Features"
label was centred by the showcase's caption rule. Both are fixed in v2 only,
to leave production untouched.

**To promote v2:** replace the body of `(marketing)/page.tsx` with
`<HomeV2 next={next} />` (one import), and delete the `dev/home-*` routes.

## 9. Decisions for the owner

1. Approve or adjust v2 copy, then promote it.
2. `/discover` (enter your domain) would be the strongest hero action, but it
   answers "That didn't work" in production until the AI key and
   `PUBLIC_RESEARCH_ENABLED` are set. Turn it on, then a v2.1 can put the
   domain box in the hero.
3. No customer logos, testimonials or numbers, because there are no live
   customers yet. Add proof when it's real.
