import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getShellChrome } from "../../../lib/data/chrome";
import { resolveDataSource } from "../../../lib/data/source";
import { canAdmin, canWrite, currentViewer } from "../../../lib/data/membership";
import { DataSourceBanner } from "./DataSourceBanner";
import { OrgShell } from "./OrgShell";
import { SetupCard } from "./SetupCard";
import { PageTransition } from "./_phone/PageTransition";
import { getOnboardingState } from "../../../lib/data/onboarding";
import { getProjectState, NO_PROJECTS } from "../../../lib/data/projects";

/**
 * Resolves `params` (async in Next 15) and enforces membership of the org in
 * the URL before rendering anything inside it.
 *
 * `notFound()` — not a 403 — when the user isn't a member. "That organization
 * exists, but you may not see it" tells anyone who can guess a slug which
 * companies are Huntloop customers. A 404 tells them nothing, and costs a
 * legitimate user nothing either, because a legitimate user is a member.
 *
 * This is a convenience check, not the security boundary. The boundary is RLS
 * in Postgres: even if this layout were removed, a query would return zero
 * rows for a non-member. Deleting this would leak nothing but an empty page.
 */
export default async function OrgLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const { source } = await resolveDataSource();

  /* `currentViewer` wraps `resolveMembership` and is React-cached, so the
     pages inside this layout can ask what the caller may do without paying for
     a second `auth.getUser()` plus join. Returns a `demo` viewer rather than
     null when there is no database — see the module for why that is a third
     state and not a shade of the other two. */
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  // db === null means either no credentials or no schema yet — both are demo
  // mode, and both are normal states during setup. Membership cannot be
  // checked against a `memberships` table that does not exist, and 404ing here
  // would make "you have one migration left to run" look like "the app is
  // broken". The DataSourceBanner on every page says which state this is.

  /* Same reasoning as the banner: rendered once in the layout, the setup card
     cannot be forgotten on a new route. It matters more here than it looks —
     a half-configured workspace behaves differently on *every* screen, not
     just the dashboard, and a user who lands on Opportunities wondering why it
     is empty needs the same explanation as one who lands on the Command
     Center. It returns null once there is nothing left to finish. */
  /* The workspace name, the plan, the opportunity count and the signed-in
     person — everything the sidebar's header and footer state as fact.
     Loaded here rather than inside OrgShell because OrgShell is a Client
     Component (it owns the collapse and drawer state and builds the icon
     list, which cannot cross the boundary as props). Independent of the
     setup state, so the two load together (PERF-001). */
  const [onboarding, chrome, projectState] = await Promise.all([
    /* A failed read here costs the setup card or the project switcher, never
       the menu. The page inside asks for itself, and says so if it can't. */
    getOnboardingState(org).catch(() => null),
    getShellChrome(org),
    getProjectState(org).catch(() => NO_PROJECTS),
  ]);

  return (
    <OrgShell
      org={org}
      chrome={chrome}
      access={{
        demo: viewer.kind === "demo",
        role: viewer.kind === "member" ? viewer.role : null,
        write: canWrite(viewer),
        admin: canAdmin(viewer),
      }}
      projects={{
        list: projectState.projects
          .filter((p) => !p.archived)
          .map((p) => ({ id: p.id, name: p.name, color: p.color, visibility: p.visibility })),
        currentId: projectState.current?.id ?? null,
        live: projectState.available,
      }}
    >
      <DataSourceBanner source={source} />
      {onboarding && <SetupCard state={onboarding} />}
      <PageTransition>{children}</PageTransition>
    </OrgShell>
  );
}
