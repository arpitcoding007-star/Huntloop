import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { APP, APP_PORT, BACKEND, MODEL, VENDORS } from "./e2e-live/ports.mjs";

/* TEST-104: vendor calls from the app go to the simulator, never the internet. */
const VENDOR_FETCH = pathToFileURL(resolve("e2e-live/vendor-fetch.mjs")).href;

/**
 * The web app against a real schema with row security on, signed in as
 * synthetic people (packages/db/testing). Nothing here can reach a hosted
 * project: the backend is in memory on the loopback interface.
 *
 *   npm run test:e2e:live
 *
 * Several shards at once, each from its own checkout: see e2e-live/ports.mjs.
 */
export default defineConfig({
  testDir: "./e2e-live",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"]],
  use: { baseURL: APP, ...devices["Desktop Chrome"], screenshot: "only-on-failure" },
  webServer: [
    { command: "node --experimental-strip-types packages/db/testing/serve.ts", url: `${BACKEND}/auth/v1/logout`, timeout: 120_000, reuseExistingServer: false },
    /* TEST-104: Gmail, the model and the other vendors, for the engine journey. */
    { command: "node e2e-live/vendors.mjs", url: `${VENDORS}/__state`, timeout: 30_000, reuseExistingServer: false },
    {
      command: `npm run build --workspace @huntloop/web && npx next start apps/web -p ${APP_PORT}`,
      url: APP,
      timeout: 300_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: BACKEND,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-anon",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
        SUPABASE_SECRET_KEY: "test-service-role",
        NEXT_PUBLIC_SITE_URL: APP,
        /* The synthetic model in serve.ts: no key exists and nothing is spent. */
        ANTHROPIC_API_KEY: "synthetic",
        ANTHROPIC_BASE_URL: MODEL,
        /* The stand-in in vendors.mjs keeps every email; none leaves this machine. */
        RESEND_API_KEY: "live-resend",
        EMAIL_FROM: "Huntloop <notifications@huntloop.test>",
        CONTACT_INBOX: "inbox@huntloop.test",
        INNGEST_EVENT_KEY: "",
        INNGEST_SIGNING_KEY: "",
        /* TEST-104: the engine journey drives /api/jobs/tick with this. */
        CRON_SECRET: "live-cron",
        NODE_OPTIONS: `--import ${VENDOR_FETCH}`,
        GOOGLE_CLIENT_ID: "live-google",
        GOOGLE_CLIENT_SECRET: "live-google",
        NEXT_PUBLIC_POSTHOG_KEY: "",
        POSTHOG_KEY: "",
        SENTRY_DSN: "",
        NEXT_PUBLIC_SENTRY_DSN: "",
        HUNTLOOP_EXCHANGE: "on",
        HUNTLOOP_BUYER_HOST: `localhost:${APP_PORT}`,
        MAILBOX_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      },
    },
  ],
});
