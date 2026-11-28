import type { ReactNode } from "react";
import { SettingsHeading } from "./SettingsHeading";

/**
 * Shell for the settings section.
 *
 * Navigation between the pages lives in the sidebar's Settings panel. Product
 * and ICP are also listed under Company, because during onboarding they are
 * the work, and afterwards they are settings; the sidebar keeps whichever
 * section you came from selected.
 */
export default async function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org } = await params;

  return (
    <div className="hl-page max-w-[880px]">
      <SettingsHeading org={org} />

      <div className="mt-5 sm:mt-6">{children}</div>
    </div>
  );
}
