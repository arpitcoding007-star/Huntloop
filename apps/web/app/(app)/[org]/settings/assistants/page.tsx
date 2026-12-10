import { notFound } from "next/navigation";
import { resourceUrl } from "../../../../../lib/agents/oauth";
import { getAssistantAccess } from "../../../../../lib/data/agents";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { routeMetadata } from "../../../../../lib/navigation/registry";
import { AssistantAccessPanel } from "./AssistantAccessPanel";

/**
 * Connected assistants (0106): whether Claude, ChatGPT and other outside
 * assistants may reach this workspace, how to connect one, which are
 * connected, and what they have asked for.
 */
export default async function AssistantsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  const viewer = await currentViewer(org);
  if (!viewer) notFound();
  const access = await getAssistantAccess(org);
  return <AssistantAccessPanel org={org} access={access} isAdmin={canAdmin(viewer)} address={resourceUrl()} />;
}

export const metadata = routeMetadata("settings.assistants");
