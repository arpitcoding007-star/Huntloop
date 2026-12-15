import Link from "next/link";
import { CircleHelp } from "lucide-react";
import type { IcpChallenge } from "@huntloop/db/icp-challenge";

/**
 * "Worth checking" — where a profile looks too broad or too early, and what to
 * do about it (`@huntloop/db/icp-challenge`). Advice only: it never blocks a
 * save, and each line goes away when the profile answers it.
 */
export function IcpChallenges({ org, challenges }: { org: string; challenges: IcpChallenge[] }) {
  if (challenges.length === 0) return null;
  const broad = challenges.some((c) => c.kind === "broad");
  const early = challenges.some((c) => c.kind === "early");
  return (
    <section aria-labelledby="icp-challenges" data-boxed className="rounded-lg bg-well p-card">
      <h3 id="icp-challenges" className="flex items-center gap-2 text-ui font-semibold text-fg">
        <CircleHelp aria-hidden className="size-4 text-brand-text" strokeWidth={1.75} />
        {broad && early ? "This looks broad, and early" : broad ? "This looks broad" : "It's early for this profile"}
      </h3>
      <p className="mt-0.5 text-caption text-fg-muted">Worth checking before Huntloop searches on it. You can save it as it is.</p>
      <ul className="mt-3 space-y-3">
        {challenges.map((c) => (
          <li key={c.id} className="text-ui">
            <p className="text-fg">{c.finding}</p>
            <p className="mt-0.5 text-fg-secondary">
              {c.suggestion}
              {c.fix === "brief" && (
                <>
                  {" "}
                  <Link href={`/${org}/assistant/knowledge#brief`} className="hl-focusable rounded-sm text-brand-text underline underline-offset-2">
                    Open the brief
                  </Link>
                </>
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
