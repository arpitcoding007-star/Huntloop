"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { ErrorState } from "@huntloop/ui";
import { LoopArt } from "./_components/loop/LoopArt";

/**
 * Route-level error boundary.
 *
 * Without this file an unhandled render error takes the whole app to Next's
 * default error screen, which in production says only "Application error".
 * That is a bad default here specifically: `lib/data/source.ts` and
 * `lib/data/opportunities.ts` *deliberately* throw rather than silently
 * falling back to fixtures — a configured deployment that quietly degraded to
 * demo data would show invented pipeline numbers as though they were real.
 * Throwing is the right behaviour, so the throw needs somewhere to land.
 *
 * `digest` is shown, not the message. Next replaces server-side error messages
 * with a digest hash in production precisely so that a database error string
 * cannot reach the browser; rendering `error.message` would print whatever
 * survived, which on a server error is the part we don't control.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  /** Asks the server again. `reset` only redraws, so it could never recover from a failed read. */
  retry: () => void;
}) {
  useEffect(() => {
    /*
     * Reported from the client, but the useful half arrives from the server.
     *
     * This component only ever sees a `digest` for a server-side failure —
     * Next replaces the message and stack before they cross the boundary. The
     * matching event with the real stack comes from `onRequestError` in
     * instrumentation.ts, and the digest is what joins the two.
     */
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-12">
      <ErrorState
        art={<LoopArt kind="error" />}
        title="This page couldn’t load"
        description="Huntloop couldn’t read what belongs here. That doesn’t mean it is empty, and nothing was changed. Try again in a moment."
        detail={error.digest ? `Reference: ${error.digest}` : undefined}
        onRetry={retry}
      />
      {/* A way out that does not depend on the failing screen. */}
      <Link
        href="/"
        className="hl-focusable rounded-sm text-ui text-fg-muted underline underline-offset-2 hover:text-fg"
      >
        Go to the home page
      </Link>
    </div>
  );
}
