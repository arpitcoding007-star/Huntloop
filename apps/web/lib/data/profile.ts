import "server-only";
import { resolveDataSource } from "./source";
import { isRenderableAvatar } from "../avatar";
import { verifiedAuthenticators } from "../two-step";

/** The signed-in person's own name, kind of work, address and picture. */
export async function getMyProfile(): Promise<{ fullName: string; role: string | null; email: string; avatarUrl: string | null }> {
  const { db } = await resolveDataSource();
  const { data: auth } = db ? await db.auth.getUser() : { data: { user: null } };
  if (!db || !auth.user) return { fullName: "", role: null, email: "", avatarUrl: null };
  const { data, error } = await db.from("profiles").select("full_name, role, avatar_url").eq("id", auth.user.id).maybeSingle();
  if (error) throw new Error(`getMyProfile: ${error.message}`);
  const avatar = data?.avatar_url ? String(data.avatar_url) : null;
  return {
    fullName: String(data?.full_name ?? ""),
    role: data?.role ? String(data.role) : null,
    email: auth.user.email ?? "",
    avatarUrl: isRenderableAvatar(avatar) ? avatar : null,
  };
}

/**
 * The signed-in person's authenticator apps (two-step sign-in, ML-2): the
 * verified ones only, newest last. Read from the auth server through
 * `getUser()`, not the session cookie, so one added in another browser shows.
 * Empty in demo mode and when nobody is signed in.
 */
export async function getMyAuthenticators(): Promise<{ id: string; name: string; addedAt: string | null }[]> {
  const { db } = await resolveDataSource();
  if (!db) return [];
  const { data } = await db.auth.getUser();
  return verifiedAuthenticators(data.user?.factors)
    .map((f) => ({ id: f.id, name: f.friendly_name || "Authenticator app", addedAt: f.created_at ?? null }))
    .sort((a, b) => String(a.addedAt).localeCompare(String(b.addedAt)));
}
