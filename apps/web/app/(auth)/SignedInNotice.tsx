import Link from "next/link";
import { Button, Note } from "@huntloop/ui";
import { getDb } from "../../lib/data/source";
import { safeNextPath } from "../../lib/safe-next";
import { CONTINUE_PATH } from "../../lib/auth-callback";

/**
 * What `/login` and `/signup` show somebody who is already signed in
 * (pass 23, A9), in place of a blank form whose only effect was another
 * email. Not an automatic redirect: "use another account" is how a person
 * changes account, and it starts on exactly these pages.
 *
 * Continue goes to the page's own `next` when it has one (an invitation, a
 * deep link), and otherwise wherever the resolver says the person belongs.
 * Returns null when nobody is signed in, or there is no database to ask.
 */
export async function SignedInNotice({ next, page }: { next: string; page: "/login" | "/signup" }) {
  const db = await getDb();
  if (!db) return null;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;

  const target = safeNextPath(next);
  return (
    <Note tone="info" className="mb-4">
      <p className="font-medium">You’re already signed in</p>
      <p className="mt-1.5 text-fg-secondary">
        As <span className="text-fg">{user.email ?? "your account"}</span>.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          href={target !== "/" ? target : CONTINUE_PATH}
          className="hl-focusable inline-flex h-8 items-center rounded-md bg-brand px-3 text-ui font-medium text-brand-ink transition-opacity duration-(--hl-duration-fast) hover:opacity-90"
        >
          Continue
        </Link>
        <form method="post" action="/auth/signout">
          <input type="hidden" name="next" value={page} />
          <Button type="submit" variant="ghost" size="sm">
            Use another account
          </Button>
        </form>
      </div>
    </Note>
  );
}
