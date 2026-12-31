import Link from "next/link";
import { Note } from "@huntloop/ui";
import { AuthForm } from "../AuthForm";
import { SignedInNotice } from "../SignedInNotice";

/**
 * What `auth/callback` and `signInWithGoogle` mean by each `?error=` code.
 * The codes carry no provider detail (see the callback), so neither does the
 * copy; an unknown code shows nothing rather than guessing.
 */
const ERRORS: Record<string, { title: string; body: string }> = {
  invalid_link: {
    title: "That sign-in link has expired or was already used",
    body: "Links work once and last an hour. Enter your email and we’ll send a new one.",
  },
  missing_code: {
    title: "That sign-in link was incomplete",
    body: "It may have been cut off when it was copied. Enter your email for a fresh link.",
  },
  oauth: {
    title: "Google sign-in didn’t finish",
    body: "Try again, or enter your email and we’ll send you a sign-in link instead.",
  },
  /* Pass 23, A7: the PKCE verifier is a cookie of the browser that asked. */
  other_device: {
    title: "That link was opened in a different browser",
    body: "Open it in the browser you asked for it from, or enter your email here for a new link that works in this one.",
  },
  /* A cancelled Google sign-in, or a provider error with no more to say. */
  incomplete: {
    title: "Sign-in didn’t finish",
    body: "Nothing was changed. Try again, or enter your email and we’ll send you a sign-in link.",
  },
};

/**
 * `next` is read here rather than in the form.
 *
 * `AuthForm` submits through a Server Action, which has no `window` to read
 * the query string from, so the destination has to travel with the request.
 * Reading it in the Server Component and passing it down keeps the form free
 * of any dependency on the browser URL — and it is validated again on the
 * server before it is used. See `lib/safe-next.ts`.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = typeof query.next === "string" ? query.next : "";
  const error =
    typeof query.error === "string" && Object.hasOwn(ERRORS, query.error)
      ? ERRORS[query.error]
      : undefined;

  return (
    <>
      {error && (
        <Note tone="warning" className="text-left">
          <p className="font-medium">{error.title}</p>
          <p className="mt-1 text-fg-secondary">{error.body}</p>
        </Note>
      )}

      <SignedInNotice next={next} page="/login" />
      <AuthForm mode="login" next={next} title="Sign in to Huntloop" lead="Know who needs you before you reach out." />

      <Link href="/signup" className="hl-focusable inline-flex min-h-11 items-center rounded-button px-4 text-ui font-semibold text-brand-text hover:underline">
        Create a workspace
      </Link>
    </>
  );
}

export const metadata = { title: "Sign in" };
