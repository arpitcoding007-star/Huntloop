import { notFound } from "next/navigation";
import { canAdmin, currentViewer } from "../../../../../lib/data/membership";
import { getAlertTargets, getHubspotConnection } from "../../../../../lib/data/integrations";
import { AlertsForm } from "./AlertsForm";
import { DemoFigures } from "../../DemoFigures";
import { IntegrationsForm } from "./IntegrationsForm";
import { routeMetadata } from "../../../../../lib/navigation/registry";

/**
 * Integrations — HubSpot sync, per the roadmap's first-and-only CRM
 * destination (`packages/crm`).
 *
 * Reads through `lib/data/integrations`, same as every other settings screen
 * reads through its own `lib/data` module — connection status is real data,
 * not a "coming soon" placeholder, so it earns the same FEAT-DEMO treatment
 * the rest of settings gets rather than a static description of the feature.
 */
export default async function IntegrationsPage({
  params,
}: {
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  const viewer = await currentViewer(org);
  if (!viewer) notFound();

  const [{ data: connection, source }, { data: alerts }] = await Promise.all([getHubspotConnection(org), getAlertTargets(org)]);

  return (
    <div className="space-y-stack">
      {source !== "live" && (
        <DemoFigures what="This is an illustrative connection state, not your account's." />
      )}
      <IntegrationsForm org={org} connection={connection} canAdmin={canAdmin(viewer)} />
      <AlertsForm org={org} targets={alerts} canAdmin={canAdmin(viewer)} />
    </div>
  );
}

export const metadata = routeMetadata("settings.integrations");
