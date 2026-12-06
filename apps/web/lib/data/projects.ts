import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { TenantClient } from "@huntloop/db";
import { currentViewer } from "./membership";
import { resolveDataSource } from "./source";

/**
 * Projects (0090): a layer inside a workspace.
 *
 * The project you are working in is kept in a cookie per workspace, so every
 * server-rendered page and every action agrees on it without a URL change.
 * "All projects" is a choice too: lists show everything you can see, and new
 * work goes to the default project.
 *
 * Before 0090 is applied there are no projects: `available` is false, every
 * filter is a no-op, and the switcher is not shown.
 */

export type ProjectColor = "blue" | "teal" | "green" | "amber" | "red" | "violet" | "slate";
export const PROJECT_COLORS: readonly ProjectColor[] = ["blue", "teal", "green", "amber", "red", "violet", "slate"];

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  color: ProjectColor;
  isDefault: boolean;
  visibility: "workspace" | "members";
  createdBy: string | null;
  archived: boolean;
}

export interface ProjectState {
  /** False until migration 0090 is applied, and in demo mode. */
  available: boolean;
  /** Every project the caller can see, archived ones last. */
  projects: ProjectSummary[];
  /** The project being worked in. Null for "All projects". */
  current: ProjectSummary | null;
  /** The workspace's default project, where unlabelled work goes. */
  fallback: ProjectSummary | null;
}

export const ALL_PROJECTS = "all";

/** The most projects a loader reads for one workspace. */
const PROJECT_CAP = 500;

/** Keyed by the workspace id, so the AI wrappers (which know only the id) read the same choice. */
export function projectCookieName(orgId: string): string {
  return `hl-project-${orgId.replace(/[^a-z0-9-]/gi, "")}`;
}

/** PostgREST's "no such table" (42P01 from Postgres, PGRST205 from the schema cache). */
function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205"));
}

const DEMO_MAIN: ProjectSummary = {
  id: "demo-main",
  name: "Main",
  description: "The demo workspace's only project.",
  color: "blue",
  isDefault: true,
  visibility: "workspace",
  createdBy: null,
  archived: false,
};

function toSummary(row: Record<string, unknown>): ProjectSummary {
  const color = String(row.color ?? "blue") as ProjectColor;
  return {
    id: String(row.id),
    name: String(row.name ?? "Project"),
    description: (row.description as string | null) ?? null,
    color: PROJECT_COLORS.includes(color) ? color : "blue",
    isDefault: Boolean(row.is_default),
    visibility: row.visibility === "members" ? "members" : "workspace",
    createdBy: (row.created_by as string | null) ?? null,
    archived: Boolean(row.archived_at),
  };
}

/** The projects, and which one this request works in. Once per request. */
export const getProjectState = cache(async (orgSlug: string): Promise<ProjectState> => {
  const none: ProjectState = { available: false, projects: [], current: null, fallback: null };
  const { db } = await resolveDataSource();
  const viewer = await currentViewer(orgSlug);
  if (!viewer) return none;
  if (!db || viewer.kind !== "member") {
    return { available: false, projects: [DEMO_MAIN], current: DEMO_MAIN, fallback: DEMO_MAIN };
  }

  const { data, error } = await db
    .from("projects")
    .select("id, name, description, color, is_default, visibility, created_by, archived_at")
    .eq("org_id", viewer.orgId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true })
    /* A workspace with more projects than this has outgrown a switcher; the
       cap only stops a silent cut at PostgREST's row limit. */
    .limit(PROJECT_CAP);
  if (isMissingTable(error)) return none;
  if (error) return none;

  const projects = ((data ?? []) as Record<string, unknown>[]).map(toSummary);
  projects.sort((a, b) => Number(a.archived) - Number(b.archived));
  const fallback = projects.find((p) => p.isDefault) ?? projects[0] ?? null;

  const chosen = (await cookies()).get(projectCookieName(viewer.orgId))?.value;
  let current: ProjectSummary | null;
  if (chosen === ALL_PROJECTS) current = null;
  else current = projects.find((p) => p.id === chosen && !p.archived) ?? fallback;

  return { available: projects.length > 0, projects, current, fallback };
});

/**
 * The project to filter a list on, or null for no filter ("All projects",
 * or a database without projects).
 */
export async function projectFilter(orgSlug: string): Promise<string | null> {
  const state = await getProjectState(orgSlug);
  return state.available ? (state.current?.id ?? null) : null;
}

/** Narrows a query to the current project when there is one. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function inProject<Q extends { eq: (column: string, value: string) => any }>(query: Q, projectId: string | null): Q {
  return projectId ? (query.eq("project_id", projectId) as Q) : query;
}

/**
 * The `project_id` a new row should carry: the current project, or the
 * default under "All projects". Undefined before 0090, so the insert names
 * no column the database lacks.
 */
export async function projectForWrite(orgSlug: string): Promise<{ project_id?: string }> {
  const state = await getProjectState(orgSlug);
  if (!state.available) return {};
  const id = state.current?.id ?? state.fallback?.id;
  return id ? { project_id: id } : {};
}

/** The current project's id for an AI run's memory, or null. */
export async function projectIdForAi(orgSlug: string): Promise<string | null> {
  const state = await getProjectState(orgSlug);
  return state.available ? (state.current?.id ?? state.fallback?.id ?? null) : null;
}

/**
 * The project an AI run works in, from the workspace id alone (the AI
 * wrappers have no slug): the chosen project if the caller can still see it,
 * else the default. Null before 0090. RLS hides a project the caller may not
 * see, so a stale cookie cannot reach into one.
 */
export const projectIdForOrg = cache(async (db: TenantClient, orgId: string): Promise<string | null> => {
  const chosen = (await cookies()).get(projectCookieName(orgId))?.value;
  const { data, error } = await db
    .from("projects")
    .select("id, is_default, archived_at")
    .eq("org_id", orgId)
    .limit(PROJECT_CAP);
  if (error || !Array.isArray(data)) return null;
  const rows = data as { id: string; is_default: boolean; archived_at: string | null }[];
  const picked = chosen && chosen !== ALL_PROJECTS ? rows.find((r) => r.id === chosen && !r.archived_at) : undefined;
  return (picked ?? rows.find((r) => r.is_default))?.id ?? null;
});

/** Members of a members-only project, for its settings. */
export async function listProjectMembers(db: TenantClient, projectId: string): Promise<string[]> {
  const { data, error } = await db.from("project_members").select("user_id").eq("project_id", projectId).limit(1_000);
  if (error) return [];
  return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
}

/**
 * The current project as a PostgREST `match` filter for list loaders:
 * `{ project_id }` in a project, `{}` under "All projects" or before 0090.
 * `.match({})` adds no filter, so a loader writes `.match(await
 * projectMatchFor(db, orgId))` once and needs no branch.
 */
export async function projectMatchFor(db: TenantClient, orgId: string): Promise<Record<string, string>> {
  try {
    const chosen = (await cookies()).get(projectCookieName(orgId))?.value;
    if (chosen === ALL_PROJECTS) return {};
    const id = await projectIdForOrg(db, orgId);
    return id ? { project_id: id } : {};
  } catch {
    return {};
  }
}

/**
 * `{ project_id }` for a new row: the current project, or the default under
 * "All projects". `{}` before 0090, so the insert names no missing column.
 */
export async function projectForWriteFor(db: TenantClient, orgId: string): Promise<{ project_id?: string }> {
  try {
    const id = await projectIdForOrg(db, orgId);
    return id ? { project_id: id } : {};
  } catch {
    return {};
  }
}
