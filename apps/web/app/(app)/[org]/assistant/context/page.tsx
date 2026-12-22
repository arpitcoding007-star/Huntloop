import { permanentRedirect } from "next/navigation";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/** What the assistant reads now sits with what it may do, on one page. */
export default async function AssistantContextPage({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await params;
  permanentRedirect(`/${org}/assistant/settings`);
}

export const metadata = routeMetadata("assistant.context");
