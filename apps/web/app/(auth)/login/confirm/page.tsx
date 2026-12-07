import Link from "next/link";
import { Note } from "@huntloop/ui";
import { emailLinkParams } from "../../../../lib/auth-callback";
import { safeNextPath } from "../../../../lib/safe-next";
import { confirmEmailLink } from "../../actions";
import { getDb } from "../../../../lib/data/source";
import { ConfirmButton } from "./ConfirmButton";

/**
 * The page an emailed sign-in link opens (pass 23, A1/A2).
 *
 * Nothing happens on load. A corporate mail filter opens every link in every
 * message it delivers, and a link that signed in on a GET was spent by the
 * filter, leaving the person an "already used" link. The button is what
 * redeems it, and it works in whichever browser the email was opened in.
 *
 * Public: it is under `/login`, and the person has no session yet.
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const link = emailLinkParams(query.token_hash, query.type);
  const next = safeNextPath(typeof query.next === "string" ? query.next : null);

  if (!link) {
    return (
      <>
        <h1 className="hl-title text-fg">That link was incomplete</h1>
        <Note tone="warning" className="mt-6">
          <p className="text-fg-secondary">
            It may have been cut off when it was copied.{" "}
            <Link href="/login" className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
              Ask for a new link
            </Link>
            .
          </p>
        </Note>
      </>
    );
  }

  const changingEmail = link.type === "email_change";
  /* SEC-004: this link replaces whatever session the browser has. Say so. */
  const db = await getDb();
  const current = db && !changingEmail ? (await db.auth.getUser()).data.user : null;
  return (
    <>
      {current && (
        <Note tone="warning" className="mb-4">
          <p className="font-medium">You’re signed in as {current.email ?? "another account"}</p>
          <p className="mt-1.5 text-fg-secondary">
            This link signs this browser in as whoever it was sent to, and replaces that session. Only continue if
            you asked for it.
          </p>
        </Note>
      )}
      <h1 className="hl-title text-fg">{changingEmail ? "Confirm your new address" : "Sign in to Huntloop"}</h1>
      <p className="mt-1.5 mb-6 text-ui text-fg-muted">
        {changingEmail
          ? "One click and your account uses this address from now on."
          : "One click and you’re in. The link works once, in this browser or any other."}
      </p>
      <form action={confirmEmailLink}>
        <input type="hidden" name="token_hash" value={link.tokenHash} />
        <input type="hidden" name="type" value={link.type} />
        <input type="hidden" name="next" value={next} />
        <ConfirmButton label={changingEmail ? "Confirm address" : "Sign in"} />
      </form>
      <p className="mt-6 text-ui text-fg-muted">
        Didn’t ask for this?{" "}
        <span className="text-fg-secondary">Close this page; nothing happens unless you click.</span>
      </p>
    </>
  );
}

export const metadata = {
  title: "Sign in",
  // The URL carries a one-time token: never indexed, never sent on as a referrer.
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
