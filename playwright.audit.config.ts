import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * The phone audit (design/mobile/AUDIT.md §5): measured layout checks and the
 * screenshot baselines, at 390 × 844 on a touch device.
 *
 *   npm run test:e2e:audit                        run it
 *   npm run test:e2e:audit -- --update-snapshots  accept a deliberate visual change
 *
 * Kept out of the ordinary suite: the screenshots are platform-specific
 * (fonts render differently on each OS), so the baselines belong to the
 * machine that made them, and the layout checks report the audit's findings
 * rather than guarding a release.
 */
export default defineConfig({
  ...base,
  testDir: "./e2e/mobile-audit",
  projects: [
    {
      name: "mobile-audit",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
});
