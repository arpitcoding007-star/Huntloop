---
description: Template legitimate interests assessment for prospect data. The facts are filled in from the code; the judgement and sign-off are the owner's and counsel's.
---

# Legitimate interests assessment: prospect data

> **Layer:** Internal · **Audience:** owner, counsel
> **Status:** DRAFT, not signed. `IDENTITY.prospectLawfulBasis` stays PENDING until this is completed and signed.

The ICO's three-part test: purpose, necessity, balancing. Facts that the code
establishes are filled in. Everything marked **[DECIDE]** is a judgement for
the business and its lawyer.

Two assessments are really needed, because there are two roles:

1. **The customer's**, as controller of its prospects. Huntloop can supply this
   as a template for customers to adopt.
2. **Huntloop's own**, for the processing it does as controller (the website
   domain check, product analytics) and to support its processor position.

This page is the first, written so customers can adapt it.

## 1. Purpose test

| Question | Answer |
|---|---|
| What is the interest? | Finding businesses that may need the customer's product and contacting relevant people at them about it: B2B direct marketing, which GDPR Recital 47 recognises may be a legitimate interest |
| Who benefits? | The customer; plausibly the prospect's employer, if the product is relevant |
| Is it lawful and specific? | Yes, if the outreach complies with electronic-marketing law in the recipient's country (see [markets.md](markets.md)) |
| **[DECIDE]** Any wider public or third-party benefit worth stating? | |

## 2. Necessity test

| Question | Answer |
|---|---|
| Is the processing needed for the purpose? | Contacting a relevant person needs their name, role and a work address |
| Is it minimised? | Only business data: name, title, seniority, employer, work email, work phone where supplied. No home addresses, personal social media, or special-category data. No guessed email addresses: without a provider result, enrichment stops (docs/security/privacy.md) |
| Is there a less intrusive way? | **[DECIDE]** e.g. contacting a generic company address first. Note this usually fails the purpose |

## 3. Balancing test

| Factor | Facts from the product |
|---|---|
| Nature of data | Work identity only; not sensitive |
| Reasonable expectation | **[DECIDE]** Senior B2B roles generally expect relevant vendor contact; junior roles and sole traders less so. Consider seniority limits |
| Source | Business data providers and public business pages. Every claim stored with its source URL |
| Impact | An email. Frequency capped by default: at least 2 days between messages, at most 6 in 30 days (a per-company limit is stored but not yet enforced) |
| Control | One-click unsubscribe, suppressed across the workspace, survives erasure. Replies asking to stop are recognised. Human approval of each message by default |
| Transparency | Privacy Policy section for non-users first; **[DECIDE]** whether the default email footer links to the sender's privacy notice (register P-3) |
| Retention | Customer-set window for never-messaged contacts, minimum 30 days |
| Profiling | Companies are scored, not people; no decision with legal or similar effect |
| Vulnerable people | Not a consumer product; no data about children |

**[DECIDE]** Conclusion: does the interest outweigh the impact? Under what conditions (e.g. seniority, countries)?

## Sign-off

| | |
|---|---|
| Assessed by | **[DECIDE]** |
| Reviewed by counsel | **[DECIDE]** |
| Date | |
| Review again | Whenever enrichment sources, fields stored or sending defaults change; at least yearly |
