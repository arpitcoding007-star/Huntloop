import { Database, FlaskConical } from "lucide-react";
import type { DataSource } from "../../../lib/data/source";

/**
 * States, in the product itself, that a screen is showing demo data.
 *
 * Huntloop's whole argument is that an unverified claim must never be
 * presented as established (§7). A dashboard rendering invented pipeline
 * numbers with no marking is exactly that failure, pointed at ourselves — and
 * it is the easy mistake to make, because fixtures are indistinguishable from
 * real data once they look plausible enough to demo.
 *
 * The two non-live states get different copy because they need different
 * actions: one is "you have no credentials", the other is "you have
 * credentials and one command left to run".
 *
 * Renders nothing when the data is live, so it costs nothing in production.
 */
export function DataSourceBanner({ source }: { source: DataSource }) {
  if (source === "live") return null;

  const noSchema = source === "no-schema";
  const Icon = noSchema ? Database : FlaskConical;

  return (
    /* On the page's gutter, so it lines up with the title under it. */
    <div className="hl-band px-gutter pt-3">
    <div
      role="status"
      /* Neutral, on the chrome's panel value with a hairline: a fact about
         the deployment, not a warning (the amber budget, tokens.css). As an
         orange band it sat directly under the amber AI Assistant button and
         the amber count, three warm things in the first 80px. A rounded
         chip rather than a square band across the column (owner, 19 Dec
         2026: no pointed corners). Its end stays clear of the
         tools that float over it. */
      className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-tile bg-panel py-2 pr-28 pl-3.5 lg:pr-40"
    >
      <Icon className="size-3.5 shrink-0 text-fg-muted" strokeWidth={1.75} />
      <span className="text-caption font-semibold text-fg">Demo data.</span>
      {/* The short form on a phone, where the full sentence took three lines
          of the first screen on every page. */}
      <span className="text-caption text-fg-secondary @2xl:hidden">
        {noSchema ? "Migrations not applied yet." : "Fixtures, not a real company."}
      </span>
      <span className="text-caption text-fg-secondary @max-2xl:hidden">
        {noSchema ? (
          <>
            Supabase is connected, but the migrations haven&rsquo;t been applied
            yet: so there are no tables to read. Run them from{" "}
            <span className="font-mono text-micro text-fg">
              packages/db/migrations
            </span>{" "}
            in order.
          </>
        ) : (
          <>
            Supabase isn&rsquo;t configured, so this screen is showing fixtures.
            Nothing here describes a real company.
          </>
        )}
      </span>
    </div>
    </div>
  );
}
