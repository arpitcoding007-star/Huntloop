import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test } from "@playwright/test";
import { VENDORS } from "./ports.mjs";

/**
 * The contact page, open: a visitor with no account writes, and the message
 * reaches the inbox. The email service is the stand-in in vendors.mjs.
 */
type Mail = { to: string[]; reply_to?: string; subject: string; text: string };
const inbox = async (words: string) =>
  ((await (await fetch(`${VENDORS}/__state`)).json()) as { mail: Mail[] }).mail.filter((m) => m.text.includes(words));

const { defaultBrowserType: _browser, ...phone } = devices["Pixel 7"]!;
for (const [name, use] of [["desktop", {}], ["phone", phone]] as const) {
  test.describe(`the contact page on a ${name}`, () => {
    test.use(use);

    test("delivers a visitor's message, and says so only then", async ({ page }) => {
      const words = `Do you cover ${name} makers in Porto?`;
      await page.goto("/for/agencies");
      await page.getByRole("contentinfo").getByRole("link", { name: "Contact" }).click();
      await expect(page).toHaveURL(/\/contact$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Talk to us");

      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

      /* Refused, with the words still there. */
      await page.getByLabel("Your message").fill(words);
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.getByText("Type your email like")).toBeVisible();
      await expect(page.getByLabel("Your message")).toHaveValue(words);
      expect(await inbox(words)).toHaveLength(0);

      await page.getByLabel("Your email").fill("ana@example.com");
      await page.getByLabel("What is it about?").selectOption({ label: "Something else" });
      await page.getByRole("button", { name: "Send message" }).click();
      await expect(page.getByRole("heading", { name: "Your message is on its way" })).toBeFocused();

      const mail = await inbox(words);
      expect(mail).toHaveLength(1);
      expect(mail[0]).toMatchObject({ to: ["inbox@huntloop.test"], reply_to: "ana@example.com" });
      expect(mail[0]!.subject).toContain("Something else");
    });
  });
}

test("a signed-out company can open the page that removes it", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByText("Remove it yourself by showing that you control its website.")).toBeVisible();
  await page.getByRole("link", { name: "Remove it yourself" }).click();
  await expect(page).toHaveURL(/\/remove$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Remove your company");
});
