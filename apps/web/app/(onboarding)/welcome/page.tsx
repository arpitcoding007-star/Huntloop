import { must } from "@huntloop/db";
import { isExchangeEnabled } from "../../../lib/exchange/flag";
import { redirect } from "next/navigation";
import { AboutYouForm } from "./AboutYouForm";
import { JoinExisting } from "./company/JoinExisting";
import { listDiscoverableWorkspaces, type DiscoverableWorkspace } from "../../../lib/data/directory";
import { rootLabel } from "@huntloop/db/identity";
import { isUserRole, type UserRole } from "../../../lib/onboarding/steps";
import { hasProfileDetailsSchema } from "../../../lib/data/onboarding-schema";
import { captureForViewer } from "../../../lib/analytics";
import { resolveDataSource } from "../../../lib/data/source";
import { listMemberships } from "../../../lib/data/destination";
import { canonicalizeDomain } from "@huntloop/db/identity";

/**
 * Step one of the funnel.
 *
 * This used to be "name your organisation" — a text box on an empty screen,
 * asked before Huntloop knew anything, whose answer was then slugified into a
 * permanent URL. It has been replaced for two reasons. The org name is a
 * better *derivation* than a question (the domain in step two yields it), and
 * the question that genuinely had nowhere else to go was this one: who is
 * using this?
 *
 * ── `?new=1` ─────────────────────────────────────────────────────────────
 *
 * The org picker links here with it, to create a second workspace. Without it
 * a user who already has one and lands on `/welcome` is sent onward rather
 * than asked their name a second time — the commonest way to reach this screen
 * unintentionally is the browser's back button.
 */
export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; d?: string; org?: string; edit?: string; job?: string }>;
}) {
  const { new: isNew, d, org, edit, job } = await searchParams;
  await captureForViewer("onboarding_step_viewed", { step: "about_you" });

  /* Carried from `/discover` via signup, so the company step opens with the
     address the visitor already used. Canonicalised rather than passed
     through: it ends up in a URL and then in an input, and a value that is not
     a hostname has no business being either. */
  const domain = d ? canonicalizeDomain(d) : null;
  /* `?job=buy` comes from /find: somebody who has already said what they need. */
  const buying = job === "buy" && isExchangeEnabled();

  const { db } = await resolveDataSource();

  let initialName = "";
  let initialRole: UserRole | null = null;
  let initialTitle = "";
  let emailDomain: string | null = null;
  let discoverable: DiscoverableWorkspace[] = [];

  if (db) {
    const { data: auth } = await db.auth.getUser();

    /* No session and a live database means the guard in `proxy.ts` let a
       request through that it should have bounced. Sending them to sign in is
       the honest response — the form below would fail at the first write. */
    if (!auth.user) redirect("/login?next=/welcome");

    const { data: profile } = await must(
      db
        .from("profiles")
        .select("full_name, role")
        .eq("id", auth.user.id)
        .maybeSingle(),
      "your profile",
    );

    initialName =
      typeof profile?.full_name === "string" ? profile.full_name : "";
    initialRole = isUserRole(profile?.role) ? profile.role : null;
    /* The title column arrives with 0102; selecting it before would fail the read above. */
    if (await hasProfileDetailsSchema(db)) {
      const { data: details } = await must(db.from("profiles").select("job_title").eq("id", auth.user.id).maybeSingle(), "your profile");
      initialTitle = typeof details?.job_title === "string" ? details.job_title : "";
    }
    /* Free-mail domains canonicalise to null (identity.ts), so a gmail address
       pre-fills nothing rather than "Gmail". */
    emailDomain = canonicalizeDomain(auth.user.email?.split("@")[1] ?? null);

    /* Already answered, and not deliberately starting another workspace? Then
       this screen has nothing to ask. Resume wherever the workspace stopped.

       Unless they came back on purpose: the progress bar and the back link
       carry `?org=`, and a visit with it is somebody editing their answer.
       Forwarding them would make step one a link that can never be reached. */
    /* `?edit=1`: somebody changing an answer before they have a workspace,
       which `?org=` cannot express. */
    if (profile?.role && !isNew && !org && !edit) {
      const memberships = await listMemberships();
      const first = memberships?.[0];
      if (first && buying) redirect(`/${first.slug}/exchange/new`);
      if (first) {
        /* Unfinished setup resumes on the objectives screen: everything
           after it is asked inside the workspace now (SPEC §3). */
        redirect(
          first.completedAt || first.step === "done"
            ? `/${first.slug}/dashboard`
            : `/welcome/objectives?org=${first.slug}`,
        );
      }
      /* Role saved but no workspace yet (they left after step one under the
         old flow): stay here and finish About you. */
    }
    if (!isNew) discoverable = await listDiscoverableWorkspaces();
  }

  const prefillDomain = domain ?? emailDomain;
  const label = prefillDomain ? rootLabel(prefillDomain) : null;
  const initialCompany = label ? label.charAt(0).toUpperCase() + label.slice(1) : "";

  return (
    <>
      <p className="text-caption text-fg-muted">1 of 2</p>
      <h1 className="hl-title mt-1 text-fg">About you</h1>
      <p className="mt-1.5 max-w-lg text-body leading-prose text-fg-muted">
        A few basics, then your workspace opens. Everything else is asked when you need it.
      </p>

      {discoverable.length > 0 && (
        <div className="mt-6">
          <JoinExisting workspaces={discoverable} />
        </div>
      )}

      <div className="mt-6">
        <AboutYouForm
          initialName={initialName}
          initialRole={initialRole}
          initialTitle={initialTitle}
          initialCompany={initialCompany}
          initialWebsite={prefillDomain ?? ""}
          prefilledFrom={domain ? "discover" : emailDomain ? "email" : null}
          isNew={Boolean(isNew)}
          job={buying ? "buy" : undefined}
        />
      </div>
    </>
  );
}

export const metadata = { title: "Set up" };
