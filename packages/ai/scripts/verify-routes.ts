/**
 * Plan P1-2: the economy routes and Opus escalation, with a scripted client.
 * No network. Runs in `npm test`.
 *
 *   node --experimental-strip-types packages/ai/scripts/verify-routes.ts
 */
import type { ModelClient, ModelRequest } from "../src/client.ts";
import { ECONOMY_ROUTES, MODELS, ROUTES, economyTasks, routeFor } from "../src/models.ts";
import type { RunRecorder } from "../src/runs.ts";
import { wholeCents } from "../src/spend.ts";
import { runTask } from "../src/task.ts";
import { classifyIntake } from "../src/tasks/intake-classify.ts";
import type { LLMTask } from "../src/task.ts";

let failures = 0;
let count = 0;
function check(label: string, ok: boolean, detail?: unknown) {
  count++;
  if (!ok) {
    failures++;
    console.log(`  ✗ ${label}${detail === undefined ? "" : `\n      ${JSON.stringify(detail)}`}`);
  }
}

console.log("routes: switching");
check("off by default: no economy tasks", economyTasks(undefined).size === 0);
check("economy turns on all five", economyTasks("economy").size === 5);
check("a list turns on only those", [...economyTasks("economy:qualify_opportunity, draft_icp")].sort().join() === "draft_icp,qualify_opportunity");
check("a task with no economy route is ignored", !economyTasks("economy:research_company").has("research_company"));
check("anything else is off", economyTasks("on").size === 0 && economyTasks("cheap").size === 0);
check("every economy route is cheaper than the route it replaces", Object.entries(ECONOMY_ROUTES).every(([task, r]) => ROUTES[task as keyof typeof ROUTES].model === MODELS.opus && r!.model === MODELS.sonnet));

const saved = process.env.HUNTLOOP_AI_ROUTES;
delete process.env.HUNTLOOP_AI_ROUTES;
check("off: the full route", routeFor("qualify_opportunity").model === MODELS.opus && !routeFor("qualify_opportunity").economy);
process.env.HUNTLOOP_AI_ROUTES = "economy:qualify_opportunity";
check("on: the economy route", routeFor("qualify_opportunity").model === MODELS.sonnet && routeFor("qualify_opportunity").economy);
check("escalated: the full route", routeFor("qualify_opportunity", { escalate: true }).model === MODELS.opus);
check("other tasks unchanged", routeFor("personalize_message").model === MODELS.opus);

console.log("routes: lean");
process.env.HUNTLOOP_AI_ROUTES = "lean";
check("lean reads and judges on Haiku", routeFor("research_company").model === MODELS.haiku && routeFor("qualify_opportunity").model === MODELS.haiku);
check("a site Huntloop could not read goes to a model with a web tool", routeFor("research_company", { needsWeb: true }).model === MODELS.sonnet);
check("a second try is Sonnet, never Opus", routeFor("qualify_opportunity", { escalate: true }).model === MODELS.sonnet);
check("what a customer reads is written by Sonnet", routeFor("personalize_message").model === MODELS.sonnet);
check("and is not retried on the model that just failed", !routeFor("personalize_message").economy);
check("no task is left on Opus", (Object.keys(ROUTES) as (keyof typeof ROUTES)[]).every((t) => routeFor(t).model !== MODELS.opus), (Object.keys(ROUTES) as (keyof typeof ROUTES)[]).filter((t) => routeFor(t).model === MODELS.opus));
check("lean is a mode of its own, not an economy list", economyTasks("lean").size === 0);
process.env.HUNTLOOP_AI_ROUTES = "economy:qualify_opportunity";

console.log("spend: fractions of a cent");
check("a whole-cent cost is exact", wholeCents(3, () => 0.99) === 3 && wholeCents(0, () => 0) === 0);
check("a fraction is sometimes a cent and sometimes nothing", wholeCents(0.4, () => 0.39) === 1 && wholeCents(0.4, () => 0.41) === 0);
{
  let i = 0;
  let total = 0;
  for (; i < 1000; i++) total += wholeCents(0.4, () => (i % 100) / 100);
  check("so a thousand calls of 0.4 cents count as 400, not nothing", total === 400, total);
}

console.log("routes: escalating");
const runs: { model: string; status: string }[] = [];
const recorder: RunRecorder = {
  async started(run) {
    runs.push({ model: run.model, status: "started" });
    return `00000000-0000-4000-8000-00000000000${runs.length}`;
  },
  async succeeded(id) {
    runs[Number(id.slice(-1)) - 1]!.status = "succeeded";
  },
  async failed(id) {
    runs[Number(id.slice(-1)) - 1]!.status = "failed";
  },
};
/* intake_classify stands in for an economy task: same runTask path. */
const task = { ...classifyIntake, name: "qualify_opportunity" } as unknown as LLMTask<Parameters<typeof classifyIntake.parse>[1], ReturnType<typeof classifyIntake.parse>>;
const input = { text: "We need 40 GPUs", categories: [{ id: "c1", path: "Electronics > GPUs" }] };
const good = { direction: "buy", categoryId: "c1", confidence: "high", summary: "We need 40 GPUs" };
const bad = { direction: "steal", categoryId: null, confidence: "high", summary: "x" };
const scripted = (answers: unknown[]): ModelClient & { seen: ModelRequest[] } => {
  const seen: ModelRequest[] = [];
  return {
    seen,
    async run(request) {
      seen.push(request);
      return { json: answers.shift(), usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 0, cacheWriteTokens: 0 }, model: request.model };
    },
  };
};
{
  const client = scripted([bad, good]);
  const out = await runTask(task, input, { orgId: "org", recorder, client });
  check("an economy answer that fails its checks is retried once on the full route", client.seen.map((r) => r.model).join() === `${MODELS.sonnet},${MODELS.opus}` && out.output.categoryId === "c1", client.seen.map((r) => r.model));
  check("both runs are recorded, the first failed", runs.length === 2 && runs[0]!.status === "failed" && runs[1]!.status === "succeeded" && runs[1]!.model === MODELS.opus, runs);
}
{
  runs.length = 0;
  const client = scripted([bad, bad]);
  let threw = false;
  try {
    await runTask(task, input, { orgId: "org", recorder, client });
  } catch {
    threw = true;
  }
  check("escalation happens once, not in a loop", threw && client.seen.length === 2, client.seen.length);
}
{
  runs.length = 0;
  const client = scripted([good]);
  await runTask(task, input, { orgId: "org", recorder, client, escalate: true });
  check("a caller can ask for the full route directly", client.seen[0]!.model === MODELS.opus);
}
{
  /* Master plan item 6: an evaluation pins the model, and nothing reroutes it. */
  runs.length = 0;
  const client = scripted([bad]);
  let threw = false;
  try {
    await runTask(task, input, { orgId: "org", recorder, client, route: { model: MODELS.haiku, effort: "low" } });
  } catch {
    threw = true;
  }
  check("a pinned route runs on exactly that model and effort", client.seen[0]!.model === MODELS.haiku && client.seen[0]!.effort === "low", client.seen[0]);
  check("a pinned route is never escalated", threw && client.seen.length === 1, client.seen.length);
}
{
  runs.length = 0;
  delete process.env.HUNTLOOP_AI_ROUTES;
  const client = scripted([bad]);
  try {
    await runTask(task, input, { orgId: "org", recorder, client });
  } catch {
    /* expected */
  }
  check("with routes off, a failed answer is not retried", client.seen.length === 1);
}
if (saved === undefined) delete process.env.HUNTLOOP_AI_ROUTES;
else process.env.HUNTLOOP_AI_ROUTES = saved;

if (failures) {
  console.log(`\nFAIL: ${failures} of ${count} checks`);
  process.exit(1);
}
console.log(`\nPASS: ${count} route checks`);
