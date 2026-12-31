import Link from "next/link";
import { redirect } from "next/navigation";
import { getDb } from "../../../../lib/data/source";
import { safeNextPath } from "../../../../lib/safe-next";
import { CONTINUE_PATH } from "../../../../lib/auth-callback";

/**
 * Where an emailed sign-in link lands (SEC-004, audit pass 24).
 *
 * A token-hash link signs this browser in as whoever it was sent to, and it
 * replaces any session the browser had. Someone could send you a link for
 * their own account, and one click on the real site would put you in their
 * workspace, where you might connect your mailbox or paste your prospects.
 * So the link stops here and says which account you are now in, before
 * anything else happens. Public: under `/login`.
 */
export default async function SignedInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const next = safeNextPath(typeof query.next === "string" ? query.next : null);
  const switched = query.switched === "1";

  const db = await getDb();
  if (!db) redirect("/login");
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      <h1 className="c-t1">You’re signed in</h1>
      <p className="c-body c-sec">
        As <span className="font-medium text-fg">{user.email ?? "this account"}</span>.
        {switched && " This replaced the account this browser was signed in to before."}
      </p>
      <p className="c-body c-sec">
        If that isn’t your address, someone else’s sign-in link was opened here. Sign out before you do anything else.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href={next !== "/" ? next : CONTINUE_PATH}
          className="hl-focusable hl-press inline-flex h-[52px] items-center rounded-button bg-(--hl-btn-primary) px-[26px] text-body font-semibold text-(--hl-btn-primary-ink) hover:bg-(--hl-btn-primary-hover)"
        >
          Continue
        </Link>
        <form method="post" action="/auth/signout">
          <input type="hidden" name="next" value="/login" />
          <button type="submit" className="hl-focusable min-h-11 rounded-button px-4 text-ui font-semibold text-brand-text hover:underline">
            Not me, sign out
          </button>
        </form>
      </div>
    </>
  );
}

export const metadata = {
  title: "Signed in",
  robots: { index: false, follow: false },
};
