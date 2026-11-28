import { redirect } from "next/navigation";
import { getDb } from "../../../../lib/data/source";
import { safeNextPath } from "../../../../lib/safe-next";
import { needsSecondStep } from "../../../../lib/two-step";
import { SecondStepForm } from "./SecondStepForm";

/**
 * The second step of signing in (ML-2), for a person who turned on an
 * authenticator app under Settings → You.
 *
 * The request guard sends a first-step session here from any page that needs
 * a session. This page decides for itself as well, because it is public and
 * can be opened directly: signed out, it is the sign-in page's job; already
 * past the second step, or with no authenticator, there is nothing to ask.
 */
export default async function SecondStepPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : null);

  const db = await getDb();
  if (!db) redirect("/login");
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const {
    data: { session },
  } = await db.auth.getSession();
  if (!needsSecondStep(user.factors, session?.access_token)) redirect(next);

  return (
    <>
      <h1 className="hl-title text-fg">Enter your code</h1>
      <p className="mt-1.5 mb-6 text-[13px] text-fg-muted">
        You turned on two-step sign-in. Open your authenticator app and enter the code it shows for Huntloop
        {user.email ? ` (${user.email})` : ""}.
      </p>

      <SecondStepForm next={next} />

      <form method="post" action="/auth/signout" className="mt-6">
        <p className="text-[13px] text-fg-muted">
          Not you, or lost the device?{" "}
          <button type="submit" className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
            Sign out
          </button>
          . If you added a spare authenticator, its code works too. Otherwise contact Huntloop: an operator can remove
          the authenticator once they have confirmed it’s you.
        </p>
      </form>
    </>
  );
}

export const metadata = { title: "Enter your code" };
