import { continueTarget, resolveVisitorDestination } from "../../../lib/data/destination";
import { SitePage } from "../_site/SiteChrome";
import { RemoveForm } from "./RemoveForm";

/**
 * KN-10: remove a company from Huntloop's shared company record.
 *
 * The page promises what `kn_remove_domain` does and nothing more: the shared
 * record forgets the company and will not read it again. It does not reach
 * into workspaces, where a user's own records are theirs to keep or delete.
 */
export default async function RemovePage() {
  const destination = await resolveVisitorDestination();
  return (
    <SitePage next={continueTarget(destination)}>
      <h1 className="hl-display text-fg">Remove your company from Huntloop's shared record</h1>
      <p className="mt-4 max-w-xl text-subhead leading-prose text-fg-secondary">
        Huntloop keeps a shared record of what companies publish about themselves on their own websites: name, size,
        country, registry numbers and role addresses such as sales@. If you run a company and want it out, prove you
        control its domain and it is removed at once. No account needed.
      </p>
      <div className="mt-8">
        <RemoveForm />
      </div>
      <section className="mt-14 max-w-xl" aria-labelledby="remove-what">
        <h2 id="remove-what" className="text-title-sm leading-8 font-semibold text-fg">
          What removal does
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-body leading-prose text-fg-secondary">
          <li>The company is hidden from the shared record and from search, and its addresses are retired.</li>
          <li>Huntloop will not read the domain into the shared record again. We keep only a one-way hash of the domain, so we can refuse it, not the domain itself.</li>
          <li>Records a Huntloop customer made in their own workspace are theirs. To be left out of their outreach, reply to their email or use its unsubscribe link.</li>
        </ul>
      </section>
    </SitePage>
  );
}

export const metadata = {
  title: "Remove your company",
  alternates: { canonical: "/remove" },
};
