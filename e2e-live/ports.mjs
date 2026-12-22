/**
 * The live suite's ports, all on 127.0.0.1. `LIVE_PORT_SHIFT` moves every one
 * of them, so its files can run at the same time from separate checkouts, each
 * with its own build and its own in-memory database:
 *
 *   LIVE_PORT_SHIFT=100 npm run test:e2e:live -- engine assistants
 *
 * `packages/db/testing/serve.ts` reads the same variable.
 */
import process from "node:process";

const shift = Number(process.env.LIVE_PORT_SHIFT ?? 0) || 0;
const at = (port) => `http://127.0.0.1:${port + shift}`;

export const APP_PORT = 3103 + shift;
export const VENDORS_PORT = 3196 + shift;
export const APP = at(3103);
export const VENDORS = at(3196);
export const MODEL = at(3197);
export const DOOR = at(3198);
export const BACKEND = at(3199);
