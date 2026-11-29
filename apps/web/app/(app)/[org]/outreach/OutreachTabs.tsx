import Link from "next/link";
import { PageToolbar, SegmentedNav } from "@huntloop/ui";

/**
 * Outreach and Outreach log as tabs in one toolbar (design/navigation/PLAN.md
 * R-6). The two pages linked to each other from their headers; tabs say they
 * are two views of one thing. Both keep their sidebar rows (decision D-2).
 */
export function OutreachTabs({ org, current }: { org: string; current: "campaigns" | "log" }) {
  return (
    <PageToolbar
      className="mt-3"
      leading={
        <SegmentedNav
          label="Outreach"
          linkComponent={Link}
          items={[
            { href: `/${org}/outreach`, label: "Campaigns and mailboxes", current: current === "campaigns" },
            { href: `/${org}/outreach/log`, label: "Outreach log", current: current === "log" },
          ]}
        />
      }
    />
  );
}
