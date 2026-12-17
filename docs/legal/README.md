---
description: Where Huntloop's public legal pages come from, and their status.
---

# Legal pages

> **Layer:** Public · **Audience:** customers, procurement, counsel, engineering · **Checked:** 17 Dec 2026

The public legal set is generated from one file, `apps/web/lib/legal.ts`: the
company facts, the decisions, the sub-processors, the cookies and the list of
pages. Changing a sub-processor or a cookie means changing that file, and
`npm run audit:site` fails when the code uses an integration or writes a cookie
the file does not declare.

| Page | Path |
|---|---|
| Terms of service | `/terms` |
| Privacy policy | `/privacy` |
| Acceptable use | `/acceptable-use` |
| Data processing agreement | `/legal/dpa` |
| Sub-processors | `/legal/subprocessors` |
| Cookies | `/legal/cookies` |
| AI | `/legal/ai` |
| Security | `/legal/security` |
| Data requests | `/legal/data-requests` |

**Status (17 Dec 2026): drafts.** Every page is reachable, says "Draft: not in
force", is excluded from search engines and is not linked from the site. They
publish with no code change once every company fact and decision in
`apps/web/lib/legal.ts` is supplied (`legalIsComplete()`), after a lawyer has
read them.

Related: [Privacy and data handling](../security/privacy.md),
[Outreach safety](../security/outreach-compliance.md),
[Security model](../security/model.md).

The compliance register, records of processing, the legitimate-interests
assessment and the incident and data-request runbooks are internal and are not
kept in this public repository.

Nothing here is legal advice.
