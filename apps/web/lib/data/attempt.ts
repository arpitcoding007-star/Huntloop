import { ReadFailed } from "@huntloop/db";

/**
 * For an action that reads outside `mutate`: a read that failed comes back as
 * a sentence for the form, which keeps what the person typed. Thrown, it would
 * replace the screen. Everything else (a redirect, a bug) still throws.
 */
export async function attempt<T>(read: Promise<T>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    return { ok: true, data: await read };
  } catch (e) {
    if (e instanceof ReadFailed) return { ok: false, error: e.message };
    throw e;
  }
}
