---
description: Which laws apply to what Huntloop does, market by market, and what each one asks of the product. Research, not legal advice.
---

# Laws by market

> **Layer:** Internal · **Audience:** owner, counsel, engineering
> **Researched:** 6 December 2026 · **Status:** research for counsel to confirm, not legal advice

Huntloop's target markets have not been decided (`DECISIONS.targetMarkets` in
`apps/web/lib/legal.ts`). This page covers the markets a B2B prospecting tool
is most likely to touch, and the one it touches regardless of where it sells:
**Australia**, where the data is hosted. Fill in the decision, then strike the
rows that do not apply.

## What Huntloop does, in legal terms

| Activity | Why it matters |
|---|---|
| Holds names, titles, work emails and phones of people who never signed up | Personal data collected *not from the person*: GDPR Art. 14 notice duty, and the lawful-basis question |
| Gets them from Apollo, Hunter, ZeroBounce and public web pages | Data-broker sourcing: some laws (California Delete Act) regulate brokers; Huntloop itself is not one because it does not sell data |
| Scores companies with AI and drafts outreach | Profiling (GDPR Art. 4(4), 21, 22) and AI rules |
| Sends email from the customer's own mailbox | Electronic-marketing law (CAN-SPAM, CASL, PECR, ePrivacy, Spam Act) applies to the customer as sender; Huntloop supplies the controls |
| Is the customer's processor for their workspace | GDPR Art. 28 contract (the DPA) |
| Stores everything in Sydney, uses US sub-processors | International-transfer rules |

## European Union

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **GDPR**, Art. 6(1)(f) | A lawful basis for prospect data, almost always legitimate interests, backed by a written balancing test | Template in [legitimate-interests-assessment.md](legitimate-interests-assessment.md). **Needs the owner and counsel to complete and sign** |
| **GDPR** Art. 13/14 | Tell people what is held, from where, why, for how long, their rights | Privacy Policy covers it, with prospects first. Art. 14(3): the customer, as controller, must inform within one month or at first contact. **Customer duty**: the Terms say so; consider a privacy-notice link in the default email footer |
| **GDPR** Art. 21(2)–(3) | Objection to direct marketing is absolute | Unsubscribe suppresses across the workspace immediately, survives erasure |
| **GDPR** Art. 22 | No solely automated decisions with legal or similar effect | None made; stated on `/legal/ai` |
| **GDPR** Art. 27 | EU representative if not established in the EU but targeting EU people | `IDENTITY.art27Required`, **undecided** |
| **GDPR** Art. 28 | Processor contract with each customer, and with each sub-processor | `/legal/dpa` drafted; **sub-processor DPAs must be signed and filed** |
| **GDPR** Art. 30 | Record of processing | [ropa.md](ropa.md) |
| **GDPR** Art. 32–34 | Security; breach to regulator in 72 h; to people if high risk | `/legal/security`, [incident-response.md](incident-response.md) |
| **GDPR** Art. 35 | Impact assessment where processing is high risk; large-scale profiling of people from third-party sources is a common trigger | **Counsel to decide whether a DPIA is required**; the LIA is a start, not a substitute |
| **GDPR** Ch. V | Transfers out of the EEA need adequacy or safeguards. Australia has **no adequacy decision**. US recipients may be covered by the EU–US Data Privacy Framework if they self-certify | `DECISIONS.transferMechanism`, **undecided**. Usually SCCs (Module 2 customer→Huntloop, Module 3 Huntloop→sub-processors) plus a transfer impact assessment |
| **ePrivacy Directive** Art. 5(3) | Consent for device storage unless strictly necessary | Every cookie and storage key is necessary or a user-set preference; no banner needed. `/legal/cookies`, enforced by LEGAL-COOKIES |
| **ePrivacy Directive** Art. 13 | Unsolicited email marketing: rules for *legal persons* (B2B) are set nationally and vary. Germany (UWG §7) effectively requires prior consent for B2B cold email; France and others allow it to professional addresses on a relevant topic | **Customer duty**, flagged in the Terms. Consider country-level warnings in the product |
| **EU AI Act** (Reg. 2024/1689, amended by the AI omnibus, Reg. 2026/1744) | Prohibited practices (Art. 5) in force since Feb 2025; AI-literacy duty (Art. 4); transparency (Art. 50); high-risk duties moved to 2 Dec 2027 (Annex III) | Not a prohibited or Annex III use. Art. 50 targets chatbots, synthetic media and published text: the assistant talks only to signed-in users. AI-drafted email disclosure is `DECISIONS.aiDraftDisclosure` |
| **Digital Omnibus (data part)** COM(2025) 837 | Proposed GDPR and cookie changes | **Not law** as of December 2026; Council position agreed, Parliament not. Re-check each quarter |

## United Kingdom

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **UK GDPR + DPA 2018** (as amended by the Data (Use and Access) Act 2025) | Mirrors the GDPR above; DUAA adds recognised legitimate interests and eases some cookie rules | Same position as the EU. Transfers from the UK need the IDTA or the UK Addendum to the SCCs |
| **PECR** reg. 22 | Consent for email marketing to *individual* subscribers; **corporate subscribers** (company addresses) can be emailed without consent if identified and given an opt-out | Sole traders and some partnerships count as individuals: **customer duty**, flagged in Terms |
| **PECR** reg. 6 | Cookie consent unless strictly necessary | As ePrivacy above |

## United States

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **CAN-SPAM** | No deceptive headers or subjects; identify as an ad where relevant; physical postal address; working opt-out honoured within 10 business days | Sending refused without a postal address; unsubscribe link and one-click header refused-if-missing; suppression is immediate |
| **CCPA/CPRA** (California) | Applies to businesses over the revenue/volume thresholds. **B2B and employee exemptions expired 1 Jan 2023**, so prospects' work data is covered | Privacy Policy states the rights, no sale/share, no discrimination; 45-day response in data-requests runbook. **Threshold applicability for Huntloop and for customers: counsel** |
| **California Delete Act / data-broker registry** | Data brokers must register and honour the DROP deletion mechanism (from Aug 2026) | Huntloop does not sell data, so it should not be a broker. Its *suppliers* (Apollo) are. **Counsel to confirm** |
| **Other state laws** (about 19–20 in force in 2026, e.g. Virginia, Colorado, Connecticut, Texas, Oregon; Indiana, Kentucky and Rhode Island from 1 Jan 2026) | Consumer rights; most **exempt B2B contact data**. Connecticut may have narrowed its exemption: verify | Low exposure while B2B-only. Re-check yearly |
| **California B.O.T. Act**, Utah AI disclosure law | Disclosure when a bot communicates to sell, in some settings | Applies to automated conversation, not human-approved email; noted under `aiDraftDisclosure` |

## Canada

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **CASL** | **Consent required** for commercial email, express or implied. Implied includes a conspicuously published business address with no "no-spam" statement, where the message is relevant to the person's role. Sender identification and unsubscribe honoured in 10 business days | Identification and unsubscribe are enforced. **Implied-consent judgement is the customer's**; consider a CASL warning when targeting .ca domains |
| **PIPEDA** | Consent-based privacy law; cross-border transfer accountability | Covered by Privacy Policy disclosures; counsel to confirm |

## Australia (hosting location)

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **Privacy Act 1988 + APPs** | Applies to organisations with turnover over A$3m, and to some smaller ones; APP 1 privacy policy, APP 5 notice, APP 8 cross-border disclosure, NDB scheme for breaches | Applicability depends on the entity: **counsel**. Privacy Act Amendment Act 2024 added a statutory tort for serious privacy invasions (from June 2025) and automated-decision transparency (from Dec 2026) |
| **Spam Act 2003** | Consent (express or inferred) for commercial email; identify sender; functional unsubscribe within 5 business days | Identification and unsubscribe enforced; consent judgement is the customer's |

## India

The owner appears to be based in India; if the business entity is Indian,
this law governs it directly.

| Law | What it asks | Where Huntloop stands |
|---|---|---|
| **DPDP Act 2023 + DPDP Rules 2025** (notified 13 Nov 2025) | Consent-centred, with limited "legitimate uses". Phased: Data Protection Board live; consent-manager registration from 13 Nov 2026; **core fiduciary duties (notice, security, breach reporting to the Board within 72 hours, erasure) from 13 May 2027** | Prospect data processed without consent fits poorly within the DPDP Act's legitimate uses. **If Indian residents' data is in scope, counsel must assess before May 2027** |

## Sources

* GDPR, Regulation (EU) 2016/679, EUR-Lex.
* AI Act status: [Usercentrics: Digital Omnibus now in force](https://usercentrics.com/knowledge-hub/eu-ai-act-high-risk-delay-article-50-transparency-consent/), [Köksal: AI adopted, data half a proposal](https://koksal.av.tr/en/legislation/eu-digital-omnibus/), [Obligara: the Digital Omnibus turns one](https://obligara.com/news/2026-11-23-digital-omnibus-gdpr-one-year). Verify against the Official Journal.
* US states: [Mayer Brown state privacy law tracker](https://www.mayerbrown.com/en/insights/resource-centers/cybersecurity-and-data-privacy-resource-center/state-privacy-law-tracker), [Enzuzo 2026 tracker](https://www.enzuzo.com/blog/us-state-privacy-laws), [Leads Now: state privacy laws and outbound sales lists](https://leadsnow.ai/us-state-privacy-laws-and-outbound-sales-lists/).
* India: [DPDP Rules 2025 (Wikipedia)](https://en.wikipedia.org/wiki/Digital_Personal_Data_Protection_Rules,_2025), [TCSA implementation roadmap](https://www.tcsa.in/resources/dpdp-rules-2025-implementation-roadmap), [dpdpactindia.com timeline](https://www.dpdpactindia.com/timeline.html).
* CAN-SPAM, CASL, PECR, Spam Act, Privacy Act 1988: the regulators' own guidance (FTC, CRTC, ICO, ACMA, OAIC). Not re-fetched for this pass; counsel should confirm current text.

Several secondary sources disagreed on dates. Where they did, the
disagreement is noted above rather than resolved by guessing.
