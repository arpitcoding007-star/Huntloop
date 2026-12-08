import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getVisibilityCenter } from "../../../../../lib/data/consent";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { VisibilityCenter } from "./VisibilityCenter";

/**
 * Your data & visibility: the Privacy, Data & Visibility Center (0105).
 *
 * One person's own choices, in one place: what others on Huntloop can see
 * about them, each optional permission with its plain-language purpose, their
 * classified addresses and whether each is confirmed, how often a shared
 * address was given out, the full history of their choices, and export,
 * correction and deletion. Admins also set the company's own permissions here.
 *
 * Nothing is on until the person turns it on, and nothing here gates any
 * other part of Huntloop. The rules are enforced in SQL; this page only
 * shows them and calls the functions that apply them.
 */
export default async function VisibilityPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const center = await getVisibilityCenter(org);
  return <VisibilityCenter org={org} center={center} isAdmin={canAdmin(viewer)} />;
}

export const metadata = routeMetadata("settings.visibility");
