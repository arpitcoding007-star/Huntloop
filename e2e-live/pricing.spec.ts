import { expect, test } from "@playwright/test";
import { DOOR } from "./ports.mjs";

/** The public page and the product's own limits are one row: read both, signed out. */
test("the pricing page shows the limits the database enforces on a free workspace", async ({ page }) => {
  const answer = await fetch(DOOR, { method: "POST", body: JSON.stringify({ op: "sql", text: "select limits from plans where id = 'free'", args: [] }) });
  const [{ limits }] = (await answer.json()) as [{ limits: Record<string, number> }];
  await page.goto("/pricing");
  for (const [key, metric] of [["opportunities", "opportunities"], ["aiRuns", "ai_runs"], ["enrich", "enrich"], ["seats", "seats"]] as const) {
    expect(limits[metric]).toBeGreaterThan(0);
    await expect(page.getByTestId(`included-${key}`)).toContainText(new RegExp(`^${limits[metric]!.toLocaleString("en")}\\s*[a-zA-Z]`));
  }
});
