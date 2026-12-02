import { redirect } from "next/navigation";

/**
 * Formerly "What do you want to get done first?" (K1). The redesign (SPEC §3)
 * replaced the single first job with the multi-select objectives screen that
 * follows About you, so this route only forwards old links and bookmarks,
 * keeping what they carried.
 *
 * `StartStep.tsx` and `startFirstJob` are no longer reached from here; they
 * are kept until nothing links to them (checked: only this page rendered
 * StartStep).
 */
export default async function StartPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; d?: string; job?: string }>;
}) {
  const { new: isNew, d, job } = await searchParams;
  const q = new URLSearchParams();
  if (isNew) q.set("new", "1");
  if (d) q.set("d", d);
  if (job === "buy") q.set("job", "buy");
  redirect(q.size ? `/welcome?${q}` : "/welcome");
}

export const metadata = { title: "Get started" };
