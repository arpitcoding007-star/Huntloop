import { notFound, permanentRedirect } from "next/navigation";
import { isExchangeEnabled } from "../../../../../lib/exchange/flag";

/**
 * Exchange alert settings live in Settings → You → Notifications now, beside
 * every other notification setting (design/navigation/PLAN.md §5.6, R-5).
 * Old links land there. Behind the flag as before.
 */
export default async function ExchangeNotificationsRedirect({ params }: { params: Promise<{ org: string }> }) {
  if (!isExchangeEnabled()) notFound();
  const { org } = await params;
  permanentRedirect(`/${org}/settings/you#exchange-alerts`);
}
