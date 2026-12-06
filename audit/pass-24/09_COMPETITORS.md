# Pass 24 · Competitive landscape (December 2026)

> Researched 7 Dec 2026 from the vendors' own pages where they could be read. 6sense (pricing 404), Exa Websets (rate-limited) and Artisan/11x (no public pricing) rely on third-party sources. Review "complaint themes" often come from competitor-written summaries: treat them as directional.

## Vendors

| Vendor | What it is | Price (Dec 2026) | Notable | Main complaints |
|---|---|---|---|---|
| **Clay** | Spreadsheet enrichment/orchestration over 150+ providers; Claygent web agent; waterfalls on every plan | Free; Launch ~$185/mo; Growth ~$495/mo (two pools: Actions <$0.01, Data Credits from $0.05; AI tokens billed at cost) — [clay.com/pricing](https://www.clay.com/pricing) | You build the agent logic column by column | Learning curve; credit burn; cost for small teams ([G2](https://www.g2.com/products/clay-com-clay/reviews_and_filters)) |
| **Apollo (+Pocus)** | Own contact DB + sequencing + dialer + AI; bought Pocus (19 Mar 2026) for signal prioritisation; MCP; "Apollo Anywhere" in ChatGPT/Claude | ~$49 / $79 / $119 per user/mo annual (third party) — [apollo.io/pricing](https://www.apollo.io/pricing) | ~$265M ARR (Sacra) | Data accuracy (mobiles, non-US, niche); bounces; Trustpilot 2.9 |
| **Pocus** | First-party + AI signals (10-Ks, podcasts, news, jobs), "Intelligent Inbox" daily list | Waitlist inside Apollo — [pocus.com](https://www.pocus.com/) | Custom AI signals | — |
| **Common Room** | Signals across web, community, social, product + Bombora intent; RoomieAI agents; Prospector DB | Essential $2,500/mo annual — [commonroom.io/pricing](https://www.commonroom.io/pricing/) | Absorbed Koala's customers | Setup, HubSpot friction, de-anonymisation doubts |
| **Unify** | Signal-to-sequence: 40+ sources, AI copy, multichannel, dialer, managed mailboxes | Free; $20 / $60 per seat; mailboxes $25/mo — [unifygtm.com/pricing](https://www.unifygtm.com/pricing) | Mailbox rotation + warmup | — |
| **Warmly** | Visitor de-anonymisation + AI chat/inbound Autopilot | From $10k/yr; Autopilot $30k — [warmly.ai/pricing](https://www.warmly.ai/pricing) | Bombora IP data | Accuracy on anonymous traffic; SMB cost |
| **6sense** | Enterprise ABM, predictive intent, AI email agents | Median ~$62k/yr (Vendr, third party) | — | Cost, opacity, add-ons |
| **Amplemarket** | All-in-one outbound around "Duo" copilot; strong deliverability tooling | Startup $600/mo — [amplemarket.com/pricing](https://www.amplemarket.com/pricing) | Domain Health Center | — |
| **Origami** | AI outbound for small teams; proposes "plays" from your website; 50+ live sources; contact waterfall (Wiza, LeadMagic, Findymail, ContactOut); own inbox; optional approval | $99 / $299 per month — [origami.chat](https://origami.chat/) | **Closest to Huntloop's positioning at SMB price** | — |
| **Exa Websets** | Agentic web search that builds entity lists and verifies each result per plain-language criterion with evidence; monitors; API + MCP | Usage-based (V2, third party) | Per-criterion evidence | No contact data, outreach or CRM — a supplier, not a rival |
| **Persana** | Clay-like workbench, waterfalls, Autopilot, research agent, AI SDR | Unpublished — [persana.ai/pricing](https://persana.ai/pricing) | — | — |
| **Actively / 11x / Artisan** | AI SDRs | 11x ~$36k/yr; Artisan and Actively unpublished | Artisan Ava 2.0 (May 2026) added approval gates | "Obviously AI" emails; 50–70% churn quoted; AI-booked meetings convert ~15% vs ~25% human ([abmatic](https://abmatic.ai/blog/ai-sdr-meetings-dont-convert)) |
| **Default** | Inbound routing, enrichment, de-anonymisation (3 credits/visitor), agents, MCP | $12k / $25k per year — [default.com/pricing](https://www.default.com/pricing) | — | — |
| **Octave** | Messaging/positioning "GTM brain": context graph of personas, plays, proof points | Platform fee + credits | Messaging as a separate layer | — |
| **Koala** | Shut down 30 Sep 2025 (acqui-hired by Cursor) | — | Not relevant | — |
| Open source | open-sdr (Firecrawl + Apollo MCP), OpenSDR MCP, OpenOutreach, QRev, ZeroGTM | Free | No data moat | — |

## Capabilities compared with Huntloop

| Capability | Clay | Apollo+Pocus | Common Room | Unify | Warmly | 6sense | Amplemarket | Origami | Exa Websets | AI SDRs | **Huntloop** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Own contact database | No (waterfall) | **Yes** | Prospector | 40+ sources | Partners | Yes | Yes | Waterfall | No | Yes | **No** |
| Waterfall enrichment | **Best** | Partial | Partial | Yes | — | — | Partial | Yes | Columns | Varies | Fallback across providers (person.match only) |
| Agentic web research | Claygent | Assistant | RoomieAI | Yes | — | Partial | Duo | Yes | **Core** | Yes | Yes (research-company, Claude web_fetch) |
| Signals: jobs, news, funding | Launch+ | Yes | Yes | Yes | Add-on | Yes | Yes | Yes | Monitors | Yes | **RSS, pages, ATS boards, page changes** |
| Third-party intent | Growth | Pocus | **Bombora** | Business | Add-on | **Native** | AI intent | — | — | Some | **No** |
| Visitor de-anonymisation | Growth | Pocus | Yes | Business | **Core** | Yes | — | Yes | — | Some | **No** |
| Evidence on every claim | Manual | No | Partial | No | No | No | No | No | **Per criterion** | No | **Every claim; fact / inference / unknown** |
| Explainable score | You build | Opaque | AI | — | Filter | Opaque | — | — | Pass/fail | Opaque | **8 named dimensions; unknown never 0** |
| Autonomy controls | — | — | — | Plays | Autopilot | — | Copilot | Optional approval | — | Approval gates (late) | **Ladder; draft-and-stop by default** |
| Sending | Clay email | Built-in | Via SEP | Managed mailboxes | Email/chat | Agents | Mailboxes + warmup | Own inbox | — | Vendor mailboxes | **Own Gmail/Outlook only** |
| CRM | Many | Many | Many | HubSpot/SFDC | Many | Many | Many | — | — | SFDC etc. | **HubSpot only** |
| Outcome learning with holdouts | No | No | No | No | No | Retraining | No | No | No | No controls | **Holdouts, tests, auto-revert** |
| Two-sided matching | No | No | No | No | No | No | No | No | No | No | **Exchange** |
| MCP server | — | Yes | Yes | — | — | — | Yes | Yes | Yes | — | **No** |
| Entry price | $0 / ~$185 | $0 / $49 | $2.5k/mo | $0 / $20 | $10k/yr | ~$60k/yr | $600/mo | $99/mo | Usage | $3.7k/mo+ | **No payment path** |

## Industry direction in 2026

1. **Agentic research is table stakes.** Now the competition is over proof and cost. Clay billing AI tokens at cost shows LLM spend is passed straight through.
2. **Signal-based selling dominates.** Apollo bought Pocus to unify signal detection, prioritisation and execution. "Custom AI signals" (an LLM reading a filing or a page change) are the frontier.
3. **Waterfall enrichment is the norm** for contact data, charging only on a hit.
4. **Third-party intent stays premium and coarse.** Buyers increasingly want first-party and public signals that come with reasons.
5. **Visitor de-anonymisation is commoditising** ($10k/yr down to 3 credits a visitor), and person-level matching is contested under GDPR.
6. **LLM-based ICP fit is replacing firmographic filters** (Websets criteria, "AI scoring"). Few show reasoning per dimension.
7. **AI SDR results are under scrutiny.** Vendors are retreating to approval gates. Apollo itself tells buyers to measure meetings held and cost-to-pipeline. **No vendor publishes holdout-controlled results.**
8. **Deliverability rules have hardened.**
   - Gmail: SPF, DKIM and DMARC with alignment, a spam rate under 0.3%, and one-click unsubscribe ([Google](https://support.google.com/a/answer/81126)); enforcement ramped up from Nov 2025 ([Google](https://support.google.com/a/answer/14229414)).
   - Outlook consumer: enforced from 5 May 2025 ([Microsoft](https://techcommunity.microsoft.com/blog/exchange/strengthening-email-ecosystem-outlooks-new-requirements-for-high-volume-senders/4399730)).
9. **MCP everywhere.** Prospecting increasingly happens inside Claude and ChatGPT.
10. **Context and messaging layers are separating** from data (Octave).

## Where Huntloop wins and where it is behind

**Wins:**
- **Evidence-first trust:** the fact / inference / unknown split, and an unknown dimension is never shown as 0.
- **Measured learning with holdouts:** unique in the market.
- **Low marginal cost:** bring-your-own mailbox and public-web signals.
- **Safe autonomy by default:** where the market is retreating to.
- **Exchange:** no competitor has an equivalent.

**Behind:**
- **No contact database.**
- **No third-party intent or visitor de-anonymisation.**
- **Integrations:** HubSpot only, and no MCP.
- **Not commercially live:** no payment path, and the learning loop hasn't run on live data.
- **Email only.**

## Ideas competitors lack or do poorly

1. **Receipts on every sentence of outreach.** Each personalised line links to its evidence row, and a line with no source can't be sent.
2. **Public lift ledger per customer:** holdout-controlled meetings held and opportunities, with confidence intervals.
3. **Evidence freshness decay.** Show "why it's no longer now", and let opportunities drop out with a reason.
4. **A Huntloop MCP server** that returns cited, three-state "who next and why" answers, not raw data.
5. **A budget-capped, cost-honest waterfall.** Escalate to paid contact data only above a score threshold, and report cost per qualified opportunity.
6. **Page-diff signals described by an LLM** ("added an EU pricing tier on 2 Dec").
7. **A deliverability guardrail on the user's own mailbox** that pauses the autonomy ladder when bounces or complaints rise.
8. **Exchange as a channel for consented warm introductions.**
9. **Calibration review between score and outcome**, with the holdout result attached to every dimension change.
10. **Plain-language ICP criteria with a pass/fail/unknown preview** on a sample before any spend.

**Bottom line:** data scale belongs to Apollo and Clay, and enterprise intent to 6sense and Common Room. Huntloop's defensible ground is the trust layer: a provable "why now", grounded drafts and measured lift. It should buy contact data through a waterfall rather than compete on it.
