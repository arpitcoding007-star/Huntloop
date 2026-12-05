---
description: What to do when personal data may have been exposed, lost or altered, with the legal clocks that start when it happens.
---

# Security incident and breach response

> **Layer:** Internal · **Audience:** owner, engineering
> **Roles to fill (Owner):** incident lead, deputy, legal contact, customer-communications lead

A **personal-data breach** is any security incident that leads to personal
data being destroyed, lost, altered, disclosed or accessed without
authorisation (GDPR Art. 4(12)). It includes accidents: an email to the wrong
customer, a cross-tenant bug, a leaked key.

## The clocks

They start when Huntloop becomes **aware**, meaning it is reasonably certain a
breach has happened, not when it finishes investigating.

| Who must be told | When | Law |
|---|---|---|
| Affected **customers** (as controllers) | `DECISIONS.breachNoticeToCustomers`: undecided. GDPR says "without undue delay" | GDPR Art. 33(2), the DPA |
| Huntloop's lead **regulator**, for breaches of its own controller data | Within 72 hours unless unlikely to cause risk | GDPR Art. 33(1), UK GDPR |
| Affected **people**, if high risk | Without undue delay | GDPR Art. 34 |
| California residents | Expedient notice where unencrypted data is acquired | Cal. Civ. Code §1798.82 |
| Australian regulator (OAIC) and people | Within 30 days of suspecting an eligible breach, assess; then notify as soon as practicable | Privacy Act NDB scheme, if covered (C-6) |
| India's Data Protection Board and people | Board in 72 hours; people without delay. Mandatory from 13 May 2027 | DPDP Rules 2025, Rule 7 |

## Steps

1. **Contain.** Stop the leak first. Tools that already exist:
   * the kill switch ([kill-switch.md](../operations/kill-switch.md)) stops all sending;
   * rotate the affected secret (Supabase keys, `MAILBOX_ENCRYPTION_KEY`, `CRON_SECRET`, provider keys); mailbox tokens can be revoked by disconnecting mailboxes;
   * "sign out of other devices" for an affected user.
2. **Open a record** (date, time aware, who, what). Keep it even if the incident turns out not to be a breach: the GDPR requires a record of every breach (Art. 33(5)).
3. **Assess.** Which workspaces, which people, which data, encrypted or not, still accessible or not. `audit_logs` (Settings → Activity) and Supabase Auth logs show who did what.
4. **Decide notifications** against the table above. Tell customers first: they have their own 72 hours.
5. **Notify.** Say what happened, what data, what was done, what they should do, and who to contact.
6. **Fix and verify**: the cause, a test that fails without the fix, and an entry in the [compliance register](compliance-register.md) log.
7. **Review** within two weeks: what would have caught it sooner.

## Severity guide

| Level | Example | Action |
|---|---|---|
| High | Cross-tenant data visible; tokens or database exposed; outreach sent from the wrong mailbox | All steps, customer notice, regulator decision within 72 h |
| Medium | One customer's data seen by a Huntloop vendor outside its role; misdirected product email | Steps 1–6, customer notice |
| Low | Attempted attack, no data reached | Record and fix |
