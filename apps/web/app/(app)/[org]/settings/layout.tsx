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
    <div className="c-page">
      <SettingsHeading org={org} />

      <div className="flex flex-col gap-[26px] [&>*]:min-w-0">{children}</div>
    </div>
  );
}
