/* eslint-disable */
// Preload for the live suite's web server (TEST-104): sends vendor calls to the
// simulator (e2e-live/vendors.mjs, 127.0.0.1:3196 unless shifted). Nothing else is changed.
import { VENDORS as SIMULATOR } from "./ports.mjs";

const VENDORS = new Set(["api.apollo.io","api.hunter.io","api.zerobounce.net","api.hubapi.com","gmail.googleapis.com","oauth2.googleapis.com","graph.microsoft.com","login.microsoftonline.com","api.resend.com"]);
const real = globalThis.fetch;
globalThis.fetch = function (input, init) {
  try {
    const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (VENDORS.has(u.hostname)) return real(`${SIMULATOR}/${u.hostname}${u.pathname}${u.search}`, init);
  } catch {}
  return real(input, init);
};
