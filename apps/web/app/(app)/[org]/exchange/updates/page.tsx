import { notFound, permanentRedirect } from "next/navigation";
import { isExchangeEnabled } from "../../../../../lib/exchange/flag";

/**
 * Exchange → Updates is now the Exchange category of the notification feed
 * (design/navigation/PLAN.md §5.6, R-5). Old links, and the digest emails
 * sent before the change, land there. Behind the flag as before.
 */
export default async function ExchangeUpdatesRedirect({ params }: { params: Promise<{ org: string }> }) {
  if (!isExchangeEnabled()) notFound();
  const { org } = await params;
  permanentRedirect(`/${org}/updates?category=exchange`);
}
