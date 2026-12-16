# Website claims audit, 16 Dec 2026

Every number, statistic, company example and product claim on the public site,
checked against the code and against what runs in production today. The goal
is credibility: nothing on the site should promise more than Huntloop can
deliver now.

**State of production on this date:** research and sending are built and
tested but switched off (`LIVE = false` in `_home/live.ts`). There are no
customers, so there are no real results to report. Scheduled work (discovery
schedules, weekly analysis) also depends on a clock that is not running yet
(Vercel cron reverted, 30d5832a).

**What was already right:** every company and person on the site is invented
and labelled as an example. Nothing is priced. There are no customer logos,
testimonials, user counts or revenue claims. The FAQ, the security page and the
AI page say plainly what is missing (no SOC 2, ISO 27001, SSO, SCIM, public
API, Slack or Salesforce). The comparison pages each say what the alternative
does better. Most of the FAQ matched the code exactly.

## Fixed

| # | Where | Was | Problem | Now |
|---|---|---|---|---|
| 1 | Loop, Track stage | `92 sent → 28 replies` | A 30% reply rate. Typical cold email gets a few percent. It was also out of line with the site's own Learning card (6 to 9%). | `6 replies` (about 6.5%) |
| 2 | Trust, learning test | `412 companies · 3 weeks`, 9.4% vs 6.1%, "clear enough to trust" | Fails Huntloop's own test. With a 20% holdout, those numbers give p ≈ 0.34, and the bar is p < 0.01 before day 120. Three weeks is also shorter than the 30-day observation window. | `3,200 companies · 10 weeks`, 241 of 2,560 vs 39 of 640 (p ≈ 0.008, passes `judge()`), counts shown, "unlikely to be chance". Added: "A small list often ends with no clear answer, and Huntloop says so." |
| 3 | Hero, learning card | After one reply: "Recent acquisitions now rank higher +4" | Says one reply changes the ranking. The real loop needs a weekly analysis, a person's approval and a tested experiment. | "Logged: a reply after an acquisition +1". Screen-reader text matches. |
| 4 | Hero | Every story gets an eager reply within two hours | Sets the expectation that replies are fast and certain. | Reply comes the next day. Note: "most first messages get no reply." |
| 5 | Funnel | `1,000 → 80 → 6 have a reason this week`, with no label | The only numbers on the home page with no example note. "This week" reads as a promised weekly yield. | "have a dated reason right now", plus a note: an example; it depends on your market and sources; some weeks it is none. |
| 6 | Closing headline | "Someone needs what you sell this week. Find them first." | A promise nobody can check, and it isn't true for every market. | "Find the companies with a reason to hear from you." |
| 7 | Loop heading and page description | "gets better with every reply" | Learning happens through a weekly review and tests, not one reply at a time. | "One loop that learns from what comes back"; the lead explains the weekly review and the testing. |
| 8 | Approval heading | "Nothing goes out without you." | Not strictly true: an owner or admin can turn on unattended sending for a campaign. | "Nothing goes out until you say so." |
| 9 | Everything → Trust | "Nothing sends without your approval… your data stays in your workspace" | Same unattended-sending gap. Data also goes to sub-processors (Anthropic, data providers). | "New campaigns send nothing you have not approved… kept apart from every other workspace." |
| 10 | Everything → Learn | "learns from every reply" | Same as #7. | "learns from replies and your edits" |
| 11 | Proof heading | "Every reason comes with proof." | An inference can't be proof. The product labels things as fact, inference or unknown. | "Every reason shows its source." |
| 12 | Connects, Exchange | "Soon" | A timing promise for something that is switched off and has no date. | "Preview, switched off" (matches the FAQ) |
| 13 | Trust, auto-revert | "a change that does harm is undone by itself" | It is undone only when the data clearly shows harm. | "a change the data shows does harm…" |
| 14 | FAQ, "Does Huntloop get better?" | "kept only if replies differ in the direction it predicted" | Wrong. In `judge()`, a supported or inconclusive result goes to a person to decide. | Says the result can be "no clear answer yet" and that you decide what to keep. |
| 15 | Use-case and comparison pages | Present tense throughout ("watched continuously", "a first scored list on the day you set it up") | No note that research and sending are off. The home page has one; these 8 pages did not. | A note under the subhead while `LIVE` is false. |
| 16 | Compare: hiring an SDR | "Commonly a third to a half of the week" | An industry statistic with no source. | "for a large share of the week" |
| 17 | Use case: outbound | "spending half their week" | Same unsourced figure. | "much of their week" |
| 18 | Compare pages | "continuously" (twice) | Work runs on a schedule, and the scheduler isn't running yet. | "on the schedule you set" / "checked on a schedule" |
| 19 | Compare: time to value | "A first scored list on the day you set it up." | True only when the market can be searched with the connected sources. | Adds that condition. |
| 20 | Use case: account-based | "We will tell you when each one wakes up" / "the week one becomes reachable" | Huntloop only sees public signals, as the page's own caveat says. | "when one shows a reason to talk" / "public signs that one may be ready" |
| 21 | Use case: founder | "the research team you cannot hire yet" | Implies a team's worth of output. | "does the research you have no time for" |
| 22 | Use case: agencies | "Projects… switch on with the next database update" | Out of date: 0090–0094 are applied in production. | Sentence removed. |
| 23 | Onboarding, goals step | "Nothing is ever sent without you approving it" | Same unattended-sending gap (#8). | "nothing is sent until you say so." |

## Added (to set expectations)

New FAQ answers, each based on the code's defaults:

- **How many companies will it find each week?** Huntloop does not promise a
  number. In a narrow market some weeks bring nothing, and Huntloop shows
  nothing rather than padding the list.
- **What reply rate should I expect?** We do not publish one. There are no
  customer results yet, and every number on the site is an example. Inside the
  app, each campaign step shows its own reply rate once it has ten sends
  (`OutreachManager.tsx`).
- **How soon will I see it learn?** By default a change is followed for 30 days
  and needs 20 companies in each group (`LEARNING_DEFAULTS`). Small lists often
  end with no clear answer.

## Checked and kept

- Fit scores of 71 to 92 on the example picks. They are labelled as examples,
  and the FAQ says a high score does not mean they will buy.
- Loop stages 312 → 267 → 84 → 186 → 92. Labelled as an example, and the
  ratios are plausible.
- The Learning card's 6.1% baseline reply rate, for outreach built on a
  specific, sourced reason. This is optimistic but plausible, and labelled as
  an example.
- "Rates appear from ten sends", "20% held back", "two-step sign-in",
  "AES-256-GCM", "row-level security", "no SOC 2", "HubSpot push", "Apollo,
  Hunter, ZeroBounce": all match the code.
- The changelog's "about a cent to read a company" in low-cost mode. This is
  release history, not a promise.
- Hero H1 "Know who needs you before you reach out". The owner chose it on
  10 Dec. A signal suggests a need but doesn't prove one; if this is ever
  revisited, "Know who has a reason to hear from you" would be the literal
  version. Left for the owner.

## Waiting on real data (owner)

When `LIVE` is switched on and real workspaces have run, these are the
numbers worth publishing, each from the database rather than written by hand:

1. Median companies with a dated reason per workspace per week, by market size.
2. Share of drafts approved without edits.
3. Reply rate on approved messages, with the sample size shown.
4. Email verification bounce rate (the Ops board already computes it).
5. Learning tests run, and how many were supported, inconclusive or harmful.

Until then, the site should show no aggregate performance numbers.
