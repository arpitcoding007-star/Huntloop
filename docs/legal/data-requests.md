---
description: The runbook for handling access, correction, erasure and objection requests, from users and from people who are not users.
---

# Handling data requests

> **Layer:** Internal · **Audience:** whoever reads the privacy mailbox
> **Public side:** `/legal/data-requests` · **Tool:** `npm run data-request -w @huntloop/db`

## Deadlines

| Law | Deadline |
|---|---|
| GDPR / UK GDPR | One month from receipt; extendable by two months for complex requests, if the person is told within the first month |
| CCPA/CPRA | Confirm receipt in 10 business days; answer in 45 days, extendable once by 45 |
| CAN-SPAM / CASL | Opt-outs within 10 business days (Huntloop does it immediately) |
| Spam Act (AU) | Unsubscribes within 5 business days |
| An objection to direct marketing | Immediately, and there is no balancing: GDPR Art. 21(3) |

## Who acts

Huntloop is the **processor** for prospect data. The customer is the
controller and decides on access, correction and erasure. Huntloop's job is
to find which customers hold the person and pass the request on, quickly.
The exception is **stopping contact**, which Huntloop does at once because it
is never wrong to stop and the law treats it as absolute.

For **users' own data**, Huntloop is the controller and acts directly. Users
can export and delete themselves in Settings → Data & privacy.

## Steps

1. **Log it.** Until a `data_requests` table exists (register P-5, needs a
   migration), keep a log outside the database with: date received, address,
   request type, workspaces found, date each customer was told, outcome,
   date closed. Do not copy message bodies into the log.
2. **Verify.** A request sent *from* the address it concerns is verified by
   that fact. Otherwise ask for proof of control of the address (e.g. reply
   from it), and nothing more. Do not ask for ID documents.
3. **Find.**
   ```
   DATABASE_URL=… npm run data-request -w @huntloop/db -- find --email person@example.com
   ```
   Lists each workspace holding the address (as a contact, in messages, or
   already suppressed) and its owners and admins. Runs read-only.
4. **Stop contact** in each workspace, if asked or if the person objects:
   ```
   … -- suppress --email person@example.com --org <workspace id> --confirm
   ```
5. **Tell each customer** (their owners and admins from step 3) what was
   asked, and that they must answer within the deadline. Tell the person who
   was told, and that the customer will respond.
6. **Act on instruction.** If a customer asks Huntloop to export or erase for
   them, or cannot act (e.g. the workspace is deleted):
   ```
   … -- export --email person@example.com --org <workspace id>
   … -- erase  --email person@example.com --org <workspace id> --confirm
   ```
   Erasure uses the same `erase_contact()` as the product. It keeps a
   one-way hash of the address in suppressions so the person cannot be
   contacted again, and writes `contact.erased` to the workspace's audit log.
   It does not reach a CRM the customer connected (HubSpot): tell the customer
   to erase the person there too. Huntloop stops pushing them once suppressed.
7. **Close** the log entry with the outcome and date.

## If nothing is found

Tell the person no Huntloop workspace holds their address. Suggest they also
ask the company that contacted them, which may hold it in other systems.
