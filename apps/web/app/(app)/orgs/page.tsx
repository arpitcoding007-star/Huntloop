import Link from "next/link";
import { sentenceCase } from "../../../lib/sentence-case";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Badge, Button, Card, CardBody, ThemeToggle } from "@huntloop/ui";
import { SignOutButton } from "../../_components/SignOutButton";
import { Plus } from "lucide-react";
import {
  LAST_ORG_COOKIE,
  listMemberships,
  resolveDestination,
  stepPath,
} from "../../../lib/data/destination";
import { listWorkspaceUsage } from "../../../lib/data/directory";
import { BrandLink } from "../../BrandLink";
import { DEMO_HOME } from "../../../lib/demo";

/**
 * Which workspace?
 *
 * ── Why this screen exists ───────────────────────────────────────────────
 *
 * Three groups of people cannot use Huntloop without it, and all three were
 * previously stuck:
 *
 *   · anyone invited to a second organisation — there was no way to reach it
 *     short of typing the slug
 *   · agencies, who keep a client that must be fully apart in its own workspace (others are projects, 0090)
 *   · anyone who created a second workspace for a second product
 *
 * `resolveDestination` sends a single-workspace user straight past this page,
 * so the common case never sees it. It only appears when there is a genuine
 * choice — and then it is the *right* answer rather than a guess, which is why
 * the resolver does not pick the alphabetically-first and call it a default.
 *
 * ── The cookie ───────────────────────────────────────────────────────────
 *
 * Choosing writes `huntloop.org`, and the resolver honours it on the next
 * sign-in. So the cost of this screen is one click, once — not one click every
 * time. The resolver re-checks membership before trusting it, because a user
 * removed from an org would otherwise be sent to a 404 by their own cookie
 * forever.
 */
export default async function OrgsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  /* `?continue=1` (pass 23, A8): "take me wherever I belong". The sign-in
     landing sends a first-step session to the second step with this as its
     destination, because only after the code can the database say which
     workspaces the person has. The resolver then honours the remembered
     workspace and the buyer home, as a sign-in without the second step does. */
  if ((await searchParams).continue === "1") redirect((await resolveDestination()).path);

  const memberships = await listMemberships();

  // No database. There is nothing to choose between, and the demo workspace is
  // the only thing that exists — sending a reviewer to an empty picker would
  // be a dead end where a working screen is one redirect away.
  if (memberships === null) redirect(DEMO_HOME);

  if (memberships.length === 0) redirect("/welcome");
  /* Straight into the workspace, set up or not — its layout carries the
     "finish setting up" card. See the rules in `resolveDestination`. */
  if (memberships.length === 1) redirect(`/${memberships[0]!.slug}/dashboard`);

  const store = await cookies();
  const last = store.get(LAST_ORG_COOKIE)?.value;

  /*
   * What each workspace has cost this month.
   *
   * The reason this page exists for agencies rather than only as a switcher:
   * ten clients is ten usage screens and no way to answer "what do I invoice
   * this one for". It is not billing — there is none — but it is the number an
   * agency actually needs, from counters the schema already keeps.
   *
   * Only rendered when there is more than one workspace, which is guaranteed
   * by the redirects above.
   */
  const usage = await listWorkspaceUsage(memberships.map((m) => m.orgId));

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line-subtle bg-panel">
        <div className="mx-auto flex max-w-[720px] items-center gap-2 px-4 py-3 sm:px-6">
          <BrandLink />
          <ThemeToggle className="ml-auto" />
          <SignOutButton />
        </div>
      </header>

      <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="hl-title text-fg">
          Which workspace?
        </h1>
        <p className="mt-1.5 text-body leading-prose text-fg-muted">
          You belong to {memberships.length} organisations. Each has its own
          customer profile, sources and pipeline.
        </p>

        <ul className="mt-section space-y-2">
          {memberships.map((m) => {
            const setUp = Boolean(m.completedAt) || m.step === "done";
            return (
              <li key={m.orgId}>
                <Card flush>
                  <CardBody>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-surface text-lead font-semibold text-brand-text">
                        {m.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1 basis-56">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-body font-medium text-fg">
                            {m.name}
                          </span>
                          <Badge variant="neutral">{sentenceCase(m.role)}</Badge>
                          {last === m.slug && (
                            <Badge variant="neutral">Last used</Badge>
                          )}
                          {/* Said plainly rather than hidden. A half-configured
                              workspace behaves differently — discovery is
                              paused until it has an ICP — and a picker that
                              did not distinguish them would make that look
                              like a fault in one of them. */}
                          {!setUp && <Badge variant="warning">Setup unfinished</Badge>}
                        </div>
                        <p className="mt-0.5 font-mono text-caption text-fg-muted">
                          /{m.slug}
                        </p>
                        {/* Only the metrics that have actually been used.
                            Rendering "0 opportunities · 0 AI runs" for a
                            workspace nobody has opened states a fact about
                            nothing, and it would sit under every row of a new
                            agency's list looking like a fault. */}
                        {usage.get(m.orgId) && (
                          <p className="mt-1 text-caption text-fg-muted">
                            {METRIC_LABELS.filter(
                              ([metric]) => (usage.get(m.orgId)?.used[metric] ?? 0) > 0,
                            )
                              .map(
                                ([metric, label]) =>
                                  `${usage.get(m.orgId)!.used[metric]!.toLocaleString()} ${label}`,
                              )
                              .join(" · ") || "Nothing used this month"}
                            <span className="text-fg-muted"> this month</span>
                          </p>
                        )}
                      </div>
                      {/* Open is always offered: an unfinished workspace is
                          still a workspace, and its dashboard says what is
                          missing. Setup is the second choice, not the only one. */}
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {!setUp && (
                          <Button
                            variant="ghost"
                            href={stepPath(m.slug, m.step)}
                            linkComponent={Link}
                          >
                            Finish setup
                          </Button>
                        )}
                        <Button
                          variant="primary"
                          href={`/${m.slug}/dashboard`}
                          linkComponent={Link}
                        >
                          Open
                        </Button>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              </li>
            );
          })}
        </ul>

        <div className="mt-section">
          <Button
            variant="ghost"
            icon={Plus}
            href="/welcome?new=1"
            linkComponent={Link}
          >
            Create another workspace
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * The metrics worth showing on a switcher, and what to call them.
 *
 * The same four names `increment_usage` writes and `plans.limits` is keyed on,
 * so a number here and a number on the usage screen inside a workspace cannot
 * disagree about what they are counting.
 */
const METRIC_LABELS: readonly [string, string][] = [
  ["opportunities", "opportunities"],
  ["ai_runs", "AI runs"],
  ["enrich", "enrichments"],
  ["emails", "emails"],
];

export const metadata = { title: "Choose a workspace" };

/* Membership is per-request and the cookie is read here, so there is nothing
   to cache and caching it would show one user another's workspace list. */
export const dynamic = "force-dynamic";
