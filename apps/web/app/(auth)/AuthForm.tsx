"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Note } from "@huntloop/ui";
import { sendMagicLink, signInWithGoogle } from "./actions";
import { initialAuthState } from "./auth-state";
import { DEMO_HOME } from "../../lib/demo";
import { Turnstile } from "./Turnstile";

/**
 * Login / signup form.
 *
 * Deliberately does not have a password field. Supabase magic links avoid
 * storing password hashes, avoid a reset flow, and avoid the class of bugs
 * that comes with both — for a product at this stage that is a straight win.
 * Google OAuth sits alongside it for people who'd rather not check email.
 *
 * The error text never distinguishes "no such account" from "wrong details".
 * That distinction is an account-enumeration oracle: it lets anyone check
 * whether a given person is a Huntloop customer. `lib/sign-in-outcome.ts`
 * answers both the same way, so this component cannot leak the difference.
 *
 * ── Why there is no Supabase client in this file ─────────────────────────
 *
 * There used to be. `createClientSideClient()` here pulled
 * `@supabase/supabase-js` into the browser bundle and made these two pages
 * 217 kB against a 136 kB baseline — on the first pages an unauthenticated
 * visitor loads (audit PERF-02). Both submissions are Server Actions now, so
 * this component is a form and a spinner. Keep it that way: an import of
 * `@huntloop/db` here silently undoes it.
 */
export function AuthForm({ mode, next, title, lead }: { mode: "login" | "signup"; next: string; title: string; lead: string }) {
  // Remounting is the only way to return `useActionState` to its initial
  // state, which is what "use a different address" means.
  const [attempt, setAttempt] = useState(0);
  return (
    <AuthFormBody
      key={attempt}
      mode={mode}
      next={next}
      title={title}
      lead={lead}
      onReset={() => setAttempt((n) => n + 1)}
    />
  );
}

/**
 * Google sign-in is offered only when the deployment says the provider is
 * enabled in Supabase. Rendering it otherwise sends every click to
 * `/login?error=oauth`.
 */
const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_AUTH_GOOGLE === "true";

function AuthFormBody({
  mode,
  next,
  title,
  lead,
  onReset,
}: {
  mode: "login" | "signup";
  next: string;
  title: string;
  lead: string;
  onReset: () => void;
}) {
  const [state, formAction] = useActionState(sendMagicLink, initialAuthState);
  const [resent, setResent] = useState(false);

  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  /*
    Both values are inlined at build time, so on a hosted deployment this
    branch means the *build* ran without them — the variables are missing
    from that project's environment, or were added after the last deploy.
    The fix there is the host's settings and a redeploy, not a local file,
    so visitors to a deployed site get a plain statement rather than
    instructions only the developer can follow.
  */
  if (!configured) {
    const local = process.env.NODE_ENV !== "production";
    return (
      <>
        <h1 className="c-t1">{title}</h1>
        <p className="c-body c-sec">{lead}</p>
      <Note tone="warning" className="text-left">
        <p className="font-medium">
          {local ? "Supabase is not configured" : "Sign-in isn’t available here yet"}
        </p>
        <p className="mt-1.5 text-fg-secondary">
          {local ? (
            <>
              There is nothing to sign in to yet. Copy{" "}
              <span className="font-mono text-caption">.env.example</span> to{" "}
              <span className="font-mono text-caption">apps/web/.env.local</span>, fill
              in the Supabase URL and publishable key, and restart the dev server.
            </>
          ) : (
            <>
              This deployment was built without its account service connected, so
              there is no way to create an account or sign in on it yet.
            </>
          )}
        </p>
        <p className="mt-3 text-fg-secondary">
          Until then the app runs on demo data, so you can{" "}
          <Link
            href={DEMO_HOME}
            className="hl-focusable rounded-sm text-brand-text underline underline-offset-2"
          >
            open your workspace
          </Link>
          .
        </p>
      </Note>
      </>
    );
  }

  if (state.status === "sent") {
    return (
      <>
        <h1 className="c-t1">Check your email</h1>
        <p className="c-body c-sec" role="status">
          {mode === "login" ? "If there is an account for " : "If an account can be created or found for "}
          <span className="font-semibold text-fg">{state.email}</span>, a link to finish is on its way. It works once, for an hour.
        </p>
        {/* The same submission again. Supabase allows one email per address
            per minute, which is why the line under it claims a request rather
            than a delivery. */}
        <form action={formAction} onSubmit={() => setResent(true)}>
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="email" value={state.email} />
          {/* Its own challenge: the first form's token was spent. */}
          <Turnstile resetKey={state} />
          <ResendButton />
        </form>
        {resent && <p className="c-sm c-sec">Asked again. One link can be sent per minute, and only the newest works.</p>}
        {mode === "login" && (
          <p className="c-sm c-sec">
            Nothing after a few minutes? Check spam, or{" "}
            <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
              create an account
            </Link>
            .
          </p>
        )}
        <Button type="button" variant="ghost" onClick={onReset} className="text-brand-text hover:text-brand-text">
          Use a different email
        </Button>
      </>
    );
  }

  return (
    <>
      <h1 className="c-t1">{title}</h1>
      <p className="c-body c-sec">{lead}</p>
      <form action={formAction} className="mt-3 flex flex-col gap-4">
        {/* Both carried in the form rather than read from `window.location`:
            the action runs on the server, where there is no window, and both
            are re-validated there anyway. */}
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="next" value={next} />
        <div className="c-list text-left">
          <div className="c-fld">
            <label htmlFor="email" className="!w-16">
              Email
            </label>
            <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" className="hl-focusable" />
          </div>
        </div>
        {/* Reset after each answer: a token works once. */}
        <Turnstile resetKey={state} />
        <SubmitButton label="Continue" />
      </form>

      {GOOGLE_ENABLED && (
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <GoogleButton />
        </form>
      )}

      {state.status === "error" && (
        <p role="alert" className="c-body text-danger-text">
          {state.message}
        </p>
      )}
      <p className="c-sm c-sec">We’ll email you a link. There’s no password to remember.</p>
    </>
  );
}

/**
 * Split out because `useFormStatus` reads the state of the nearest enclosing
 * form, and only reports `pending` from a component *inside* it. Called in the
 * parent it returns false forever, which is the kind of bug that looks like a
 * slow network.
 */
function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="primary"
      size="lg"
      className="w-full"
      disabled={pending}
    >
      {pending ? "Sending…" : label}
    </Button>
  );
}

function ResendButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
      {pending ? "Sending…" : "Send it again"}
    </Button>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="secondary"
      size="lg"
      className="w-full"
      disabled={pending}
    >
      {pending ? "Opening Google…" : "Continue with Google"}
    </Button>
  );
}
