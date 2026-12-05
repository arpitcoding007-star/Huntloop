---
description: Quarterly legal, privacy and compliance review of Huntloop. Re-checks every legal page against the code and the law, updates docs/legal/compliance-register.md, and fixes what code alone can fix.
argument-hint: "[full | code | law] [--since <git-ref>]"
---

# Huntloop compliance audit

Arguments: `$ARGUMENTS`

The loop this runs is described in `docs/legal/compliance-loop.md`. Read it,
`docs/legal/compliance-register.md` and `apps/web/lib/legal.ts` first.

## Rules that never bend

1. **Never invent a legal fact.** Never fill an `IDENTITY` or `DECISIONS`
   value in `apps/web/lib/legal.ts`. Company names, addresses, jurisdictions,
   contact addresses, lawful bases, liability terms and transfer mechanisms
   come only from the owner, in chat, in their own words.
2. **Every claim on a legal page must be true of the code.** If a page says
   something the code does not do, fix the page or the code, and record which.
3. **Flag, don't decide.** Anything that needs legal judgement goes in the
   register under "Needs counsel", with why.
4. Migrations still need the owner's go-ahead before they are pushed
   (memory: work directly on main).

## Scope

- empty or `full`: both parts below.
- `code`: Part A only. `law`: Part B only.
- `--since <ref>`: limit Part A to `git diff --name-only <ref>..HEAD`, plus
  the register's open items. Default: the commit that last changed the
  register's "Last reviewed" line.

## Part A: the code against the pages

1. Run `npm run audit:site` and read every `LEGAL-*` result.
2. Walk the trigger table in `docs/legal/compliance-loop.md` against the
   changed files. For each trigger hit, open the listed legal page and
   confirm it is still true. Typical things to look for:
   - a new vendor, adapter, SDK or `fetch` to a third party (sub-processors);
   - a new column holding personal data, and whether `erase_contact()` and
     `export_contact()` cover it;
   - a new cookie or storage key, or one in an existing file (LEGAL-COOKIES
     cannot see those);
   - changes to AI tasks (`packages/ai/src/models.ts`), sending defaults,
     unattended sending, unsubscribe, retention jobs, hosting regions;
   - anything about billing, or the Exchange flag.
3. Re-read each page under `apps/web/app/(marketing)/` that `LEGAL_PAGES`
   lists, end to end, against the code it cites. Prefer reading the code to
   reading old docs.
4. Fix what code alone can fix (wording, lists in `lib/legal.ts`, audit
   checks), with a CHANGELOG `[Unreleased]` entry. Verify with
   `npm run typecheck`, `npm run lint`, `npm run audit:site`, and by opening
   the changed pages in the browser preview.

## Part B: the law against the pages

1. For each market in `docs/legal/markets.md`, search for changes since the
   page's **Researched** date: new laws in force, phase dates reached,
   regulator guidance, enforcement against B2B prospecting or cold email,
   and the status of anything marked "not law" or "verify". Prefer
   regulators' and official-journal sources; note where secondary sources
   disagree rather than picking one.
2. Update `markets.md` (rows, sources, the **Researched** date).
3. Turn each change that affects Huntloop into a register item.

## Finish

1. Update `docs/legal/compliance-register.md`: close what is done, add new
   findings with IDs, set **Last reviewed** to today and **Next review due**
   to 90 days later, and add a line to its log. This resets LEGAL-FRESH.
2. Commit on main (`docs(legal): compliance review YYYY-MM-DD` or a `feat`/
   `fix` if code changed) and push, per the repository's usual rules.
3. Report to the owner in plain words: what changed, what you fixed, and the
   list of facts and decisions still waiting on them or on counsel, with the
   most urgent first.
