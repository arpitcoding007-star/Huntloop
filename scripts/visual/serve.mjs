/**
 * The whole product on this machine, with a real schema and invented data, for
 * looking at screens. Nothing here can reach a hosted project: the database is
 * in memory (packages/db/testing), the model and the vendors are stand-ins, and
 * every port is on the loopback interface.
 *
 *   node scripts/visual/serve.mjs            # build, then start
 *   node scripts/visual/serve.mjs --no-build # start the last build
 *   node scripts/visual/serve.mjs --dev      # the dev server, for iterating
 *
 * Then, in another terminal, `node scripts/visual/shots.mjs before`.
 * `LIVE_PORT_SHIFT` moves every port, as in e2e-live/ports.mjs.
 */
import { spawn } from "node:child_process";
import { Buffer } from "node:buffer";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

process.env.LIVE_PORT_SHIFT ??= "400";
const { APP, APP_PORT, BACKEND, MODEL } = await import("../../e2e-live/ports.mjs");
const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const vendorFetch = pathToFileURL(resolve("e2e-live/vendor-fetch.mjs")).href;

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: BACKEND,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-anon",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon",
  SUPABASE_SECRET_KEY: "test-service-role",
  NEXT_PUBLIC_SITE_URL: APP,
  ANTHROPIC_API_KEY: "synthetic",
  ANTHROPIC_BASE_URL: MODEL,
  RESEND_API_KEY: "live-resend",
  EMAIL_FROM: "Huntloop <notifications@huntloop.test>",
  CONTACT_INBOX: "inbox@huntloop.test",
  INNGEST_EVENT_KEY: "",
  INNGEST_SIGNING_KEY: "",
  CRON_SECRET: "live-cron",
  GOOGLE_CLIENT_ID: "live-google",
  GOOGLE_CLIENT_SECRET: "live-google",
  NEXT_PUBLIC_POSTHOG_KEY: "",
  POSTHOG_KEY: "",
  SENTRY_DSN: "",
  NEXT_PUBLIC_SENTRY_DSN: "",
  HUNTLOOP_EXCHANGE: "on",
  HUNTLOOP_BUYER_HOST: `localhost:${APP_PORT}`,
  MAILBOX_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
};

const children = [];
const start = (args, extra = {}) => {
  const child = spawn(process.execPath, args, { stdio: "inherit", env: { ...env, ...extra } });
  children.push(child);
  return child;
};
const stop = () => {
  for (const c of children) c.kill();
  process.exit();
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

/* `--app-only` leaves the backend that is already running, and its data, alone. */
if (!process.argv.includes("--app-only")) {
  start(["--experimental-strip-types", "--no-warnings", "packages/db/testing/serve.ts"]);
  start(["e2e-live/vendors.mjs"]);
}
if (!process.argv.includes("--backend-only")) {
  const dev = process.argv.includes("--dev");
  if (!dev && !process.argv.includes("--no-build")) {
    const code = await new Promise((done) => start([nextBin, "build", "apps/web"]).on("exit", done));
    if (code) stop();
  }
  start([nextBin, dev ? "dev" : "start", "apps/web", "-p", String(APP_PORT)], { NODE_OPTIONS: `--import ${vendorFetch}` });
}
