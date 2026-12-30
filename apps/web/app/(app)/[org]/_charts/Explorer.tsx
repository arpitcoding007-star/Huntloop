"use client";

import Link from "next/link";
import { MetricExplorer, type MetricExplorerProps } from "@huntloop/ui";

/** `MetricExplorer` with this app's links. A page is a Server Component and cannot hand `next/link` across itself. */
export function Explorer(props: Omit<MetricExplorerProps, "linkComponent">) {
  return <MetricExplorer {...props} linkComponent={Link} />;
}
