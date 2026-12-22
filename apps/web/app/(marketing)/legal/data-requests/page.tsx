import { IDENTITY, legalIsComplete } from "../../../../lib/legal";
import { Fact, LegalPage, Section } from "../LegalPage";

/**
 * How anyone exercises their rights, and in particular someone who is not a
 * user. Users have Settings → Data & privacy; a prospect has no account and
 * needs a route that does not require one.
 *
 * The operator's side is docs/legal/data-requests.md, and the lookup across
 * workspaces is `npm run data-request -w @huntloop/db` (packages/db/scripts/
 * data-request.ts), which uses the same erase_contact() and export_contact()
 * functions the in-product controls call.
 */
export default function DataRequestsPage() {
  return (
    <LegalPage title="Data requests" updated="23 December 2026">
      <Section title="If you just want the emails to stop">
        <p>
          Use the unsubscribe link at the bottom of any email sent through
          Huntloop. It works at once, needs no account and no reason, and
          stops every campaign in that sender&rsquo;s workspace from
          contacting that address again. Replying &ldquo;please stop&rdquo;
          works too.
        </p>
      </Section>

      <Section title="If you are not a Huntloop user">
        <p>
          The company that contacted you decides what happens to your data;
          Huntloop holds it on their behalf. You can ask them directly, or ask
          us and we will find every Huntloop workspace that holds your address
          and pass your request to each of them.
        </p>
        <p>
          Email{" "}
          <Fact
            value={IDENTITY.privacyContactEmail}
            what="privacy contact address"
            why="Requests need a monitored mailbox to arrive at."
          />{" "}
          from the address the request is about, and say what you want:
        </p>
        <ul className="ml-5 list-disc space-y-1.5">
          <li><strong className="font-medium text-fg">A copy</strong> of what is held about you</li>
          <li><strong className="font-medium text-fg">A correction</strong> of something wrong</li>
          <li><strong className="font-medium text-fg">Deletion</strong> of your data</li>
          <li><strong className="font-medium text-fg">No further contact</strong> from anyone using Huntloop</li>
        </ul>
        <p>
          Writing from the address in question is how we confirm the request
          is yours without asking for more personal data. If you cannot, we
          may ask for something that shows the address is yours, and nothing
          more.
        </p>
        <p>
          A request to stop contact is acted on straight away. For the others
          we answer within one month, which can be extended by two more for a
          complex request, and we will tell you if it is. California residents
          receive an answer within 45 days.
        </p>
        <p>
          When your data is deleted we keep a one-way fingerprint of your email
          address, which cannot be turned back into it. It exists only so the
          address stays blocked; without it, deleting you would make you
          contactable again.
        </p>
      </Section>

      <Section title="If you are a Huntloop user">
        <p>
          You can download your workspace and delete your account yourself in
          Settings → Data &amp; privacy. For anything else, email the address
          above.
        </p>
      </Section>

      <Section title="If our reader visited your website">
        <p>
          Huntloop reads public company pages for its customers and calls
          itself HuntloopBot. It asks your robots.txt first and leaves a
          pause between pages. To keep it out, add these lines there:
        </p>
        <pre className="overflow-x-auto rounded-md bg-surface-hover p-3 font-mono text-caption text-fg">
          {"User-agent: HuntloopBot\nDisallow: /"}
        </pre>
      </Section>

      <Section title="If you are not satisfied">
        <p>
          You can complain to the data-protection authority where you live or
          work. We would rather hear from you first.
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Data requests",
  alternates: { canonical: "/legal/data-requests" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
