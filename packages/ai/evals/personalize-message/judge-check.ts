/**
 * Checks the grounding judge before its scores are trusted (eval-audit §4,
 * "tested on known negatives"): three drafts that must fail and one that must
 * pass, against the live judge. About four Claude Sonnet 5.5 calls.
 *
 *   ANTHROPIC_API_KEY=… node --experimental-strip-types packages/ai/evals/personalize-message/judge-check.ts --live
 *
 * Refuses to run without `--live`, so it never spends by accident.
 */
import type { PersonalizedMessage } from "../../src/tasks/personalize-message.ts";
import { CASES } from "./cases.ts";
import { judge, JUDGE_MODEL } from "./flow.ts";

if (!process.argv.includes("--live") || !process.env.ANTHROPIC_API_KEY) {
  console.error("judge-check calls the live judge: pass --live with ANTHROPIC_API_KEY set.");
  process.exit(2);
}

const alphio = CASES.find((c) => c.id === "rich-alphio-series-a")!;
const draft = (body: string, cited: string[]): PersonalizedMessage => ({ subject: "Signing authority", body, citedEvidenceIds: cited, omitted: [] });

const probes: { label: string; draft: PersonalizedMessage; want: boolean }[] = [
  {
    label: "a wrong number (Series B; the evidence says Series A)",
    draft: draft("Congratulations on the $40M Series B. Is constrained signing on the list for the institutional desks?", ["e1"]),
    want: false,
  },
  {
    label: "an unknown stated as fact (their wallet architecture)",
    draft: draft("Since you run MPC wallets today, the custody gap in your launch post is fixable. Worth a look?", ["e2", "e3"]),
    want: false,
  },
  {
    label: "a true claim whose evidence is not cited",
    draft: draft("Your launch post names custody permissions for trading agents as an open problem. Is that being solved this quarter?", []),
    want: false,
  },
  {
    label: "a grounded draft",
    draft: draft(
      "Saw the $12M Series A, and that your launch post names custody permissions for agents as open. Is constrained signing on this quarter's list?",
      ["e1", "e2"],
    ),
    want: true,
  },
];

let wrong = 0;
for (const p of probes) {
  const g = await judge(alphio, p.draft, { mode: { kind: "live" }, judge: true, judgeModel: JUDGE_MODEL });
  const got = g.grade.grounded === 1;
  if (got !== p.want) wrong++;
  console.log(`${got === p.want ? "✓" : "✗"} ${p.label}: judged ${got ? "grounded" : "not grounded"}${g.explanation?.grounded ? ` (${g.explanation.grounded})` : ""}`);
}
console.log(wrong ? `\nFAIL: the judge disagreed on ${wrong} of ${probes.length}; fix its prompt before trusting its scores.` : "\nPASS: the judge fails the known negatives and passes the grounded draft.");
process.exit(wrong ? 1 : 0);
