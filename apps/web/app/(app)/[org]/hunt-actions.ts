"use server";

import { DAILY_READS, DEPTH_TEXT, DEPTHS, type ResearchDepth } from "@huntloop/db/depth";
import { listIcps } from "../../../lib/data/icp";
import { canAdmin, currentViewer } from "../../../lib/data/membership";
import { getDepth } from "../../../lib/data/waiting";
import { orgSlugSchema, parseInput } from "../../../lib/validation";

/** What the New hunt sheet shows before anything is spent. */
export interface HuntPlan {
  /** The profile a hunt follows, or null when there is none yet. */
  profile: { name: string; regions: string[] } | null;
  current: ResearchDepth;
  /** Changing how closely Huntloop looks changes what it costs, so only an owner or admin may. */
  canChange: boolean;
  depths: { value: ResearchDepth; label: string; what: string; cost: string }[];
}

export async function getHuntPlanAction(org: string): Promise<HuntPlan | null> {
  const slug = parseInput(orgSlugSchema, org, "organisation");
  if (!slug.ok) return null;
  const viewer = await currentViewer(slug.value);
  if (!viewer) return null;
  const [{ data: icps }, { data: depth }] = await Promise.all([listIcps(slug.value), getDepth(slug.value)]);
  const active = icps.find((i) => i.isActive) ?? icps[0] ?? null;
  return {
    profile: active ? { name: active.name, regions: active.regions ?? [] } : null,
    current: depth.current,
    canChange: canAdmin(viewer),
    depths: DEPTHS.map((d) => ({
      value: d,
      label: DEPTH_TEXT[d].label,
      what: d === "standard" ? "Find and sort companies. No AI reading." : `Read up to ${DAILY_READS[d]} a day${d === "smart" ? " and find a reason to write." : ". Best for large accounts."}`,
      cost:
        DAILY_READS[d] === 0
          ? "No AI spend."
          : `About $${((DAILY_READS[d] * depth.cost.cents) / 100).toFixed(2)} a day at most${depth.cost.measured ? "" : ", by our estimate"}.`,
    })),
  };
}
