import { currentViewer } from "../../../../../../lib/data/membership";
import { exportMyData, hasConsentSchema } from "../../../../../../lib/data/consent";
import { resolveDataSource } from "../../../../../../lib/data/source";

/**
 * Your own data as JSON: GET `/{org}/settings/visibility/export` (0105).
 *
 * The person's profile, permissions, permission history, addresses and how
 * often a shared address was given out. Read through row-level security as
 * that person, so it can contain nothing of anyone else's. Workspace data is
 * the workspace's, exported by its admins under Data & privacy.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) return new Response("Not found", { status: 404 });

  const { db } = await resolveDataSource();
  if (!db) return new Response("This deployment has no database connected, so there is nothing to export.", { status: 409 });
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) return new Response("Sign in again to download your data.", { status: 401 });
  if (!(await hasConsentSchema(db))) return new Response("Your data export switches on once the latest database update is applied.", { status: 409 });

  const body = await exportMyData(db, auth.user.id);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="huntloop-my-data-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
