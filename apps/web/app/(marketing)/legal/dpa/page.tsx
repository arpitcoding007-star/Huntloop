import Link from "next/link";
import { DECISIONS, HOSTING, IDENTITY, PROSPECT_FIELDS, legalIsComplete } from "../../../../lib/legal";
import { Fact, LegalPage, Section, legalLink } from "../LegalPage";

/**
 * The Data Processing Agreement, as GDPR Article 28(3) requires one.
 *
 * ── How it was written ───────────────────────────────────────────────────
 *
 * Article 28(3) lists what a controller–processor contract must contain:
 * subject matter, duration, nature and purpose, types of data, categories of
 * people, and eight processor obligations (a)–(h). Each section below maps to
 * one of them, and the clause letter is in the heading's comment so a
 * reviewer can check coverage in one pass.
 *
 * What the processing *is* — the data, the people, the processors, the
 * hosting, the deletion behaviour — comes from lib/legal.ts and the code it
 * cites. What the business *promises* beyond the law (notice periods,
 * breach timing, liability) is a DECISIONS field, shown as a visible gap
 * until it is decided. The SCCs and the UK Addendum are incorporated by
 * reference rather than reproduced; which modules apply is a decision too.
 *
 * This is a template in a lawyer's hands, not a substitute for one.
 */
export default function DpaPage() {
  return (
    <LegalPage title="Data Processing Agreement" updated="6 December 2026">
      <Section title="Who this is between">
        <p>
          This agreement is between the customer who has accepted the{" "}
          <Link href="/terms" className={legalLink}>Terms of Service</Link>{" "}
          (the <em>controller</em>) and{" "}
          <Fact value={IDENTITY.entityName} what="registered entity name" why="The processor has to be a named legal person." />{" "}
          (<em>Huntloop</em>, the <em>processor</em>). It forms part of the Terms
          and applies whenever Huntloop processes personal data for the
          customer under the GDPR, the UK GDPR or any similar law. Where it
          conflicts with the Terms on data protection, this agreement wins.
        </p>
      </Section>

      {/* Art. 28(3): subject matter, duration, nature and purpose */}
      <Section title="What is processed, and why">
        <p>
          <strong className="font-medium text-fg">Purpose.</strong> To provide
          the Huntloop service: finding and researching companies that may fit
          the customer&rsquo;s ideal customer profile, finding contact details,
          drafting and sending the customer&rsquo;s outreach from the
          customer&rsquo;s own mailbox, syncing replies, and syncing with the
          customer&rsquo;s CRM.
        </p>
        <p>
          <strong className="font-medium text-fg">Duration.</strong> For as
          long as the customer&rsquo;s workspace exists, and then until
          deletion as described below.
        </p>
        <p>
          <strong className="font-medium text-fg">People concerned.</strong>{" "}
          The customer&rsquo;s users, and people at companies the customer
          researches or contacts (prospects).
        </p>
        <p>
          <strong className="font-medium text-fg">Data about prospects.</strong>
        </p>
        <ul className="ml-5 list-disc space-y-1">
          {PROSPECT_FIELDS.map((f) => (
            <li key={f}>{f}</li>
          ))}
          <li>Messages exchanged with them through the customer&rsquo;s mailbox</li>
        </ul>
        <p>
          <strong className="font-medium text-fg">Data about users.</strong>{" "}
          Email address, name, role in the workspace, and what they write and
          configure.
        </p>
        <p>
          Huntloop is not designed for special-category data (health,
          political opinions, religion and similar) or data about children,
          and the customer must not put it in.
        </p>
      </Section>

      {/* Art. 28(3)(a) */}
      <Section title="Instructions">
        <p>
          Huntloop processes the personal data only on the customer&rsquo;s
          documented instructions. Those instructions are this agreement, the
          Terms, and what the customer configures and does in the product.
          Huntloop will tell the customer if it believes an instruction breaks
          data-protection law, and if the law itself requires processing
          (for example a court order), Huntloop will say so first unless the
          law forbids that.
        </p>
      </Section>

      {/* Art. 28(3)(b) */}
      <Section title="Confidentiality">
        <p>
          Everyone at Huntloop who can access customer personal data is bound
          by a duty of confidentiality.
        </p>
      </Section>

      {/* Art. 28(3)(c), Art. 32 */}
      <Section title="Security">
        <p>
          Huntloop applies the measures described on the{" "}
          <Link href="/legal/security" className={legalLink}>Security page</Link>,
          which is Annex II to this agreement. They include row-level
          isolation between workspaces enforced by the database, encryption
          in transit, application-level encryption of stored mailbox and CRM
          tokens, password-free sign-in with optional two-step verification,
          bounded and validated input, and an exportable activity log.
          Huntloop may improve these measures but will not reduce their
          overall level.
        </p>
      </Section>

      {/* Art. 28(3)(d), 28(2), 28(4) */}
      <Section title="Sub-processors">
        <p>
          The customer authorises the sub-processors on the{" "}
          <Link href="/legal/subprocessors" className={legalLink}>sub-processor page</Link>,
          which is Annex III. Huntloop puts each under written terms that
          protect the data at least as well as this agreement, and stays
          responsible for them.
        </p>
        <p>
          <Fact
            value={DECISIONS.subprocessorNotice}
            what="notice period and objection process for new sub-processors"
            why="Article 28(2) requires prior notice and a right to object. Commonly 30 days."
          />
        </p>
      </Section>

      {/* Art. 28(3)(e) */}
      <Section title="Helping with people's requests">
        <p>
          Customers can export, correct and erase a prospect&rsquo;s data
          themselves in the product, and every unsubscribe suppresses the
          address across the workspace at once. If a person asks Huntloop
          directly, Huntloop will pass the request to the customer without
          undue delay and will not answer it on the customer&rsquo;s behalf
          except to stop contact, which it may do immediately.
        </p>
        <p>
          Erasing a person in Huntloop does not delete them from a CRM the
          customer connected, such as HubSpot: that is the customer&rsquo;s own
          system, and the customer erases there. Huntloop never pushes a person
          whose address is suppressed.
        </p>
      </Section>

      {/* Art. 28(3)(f), Art. 33 */}
      <Section title="Breaches">
        <p>
          Huntloop will tell the customer about a personal-data breach
          affecting their workspace{" "}
          <Fact
            value={DECISIONS.breachNoticeToCustomers}
            what="breach notice period to customers"
            why="Customers under the GDPR must notify their regulator within 72 hours of becoming aware, so processors usually commit to 24 to 48 hours."
          />
          , with what is known about it, and will keep them updated. The
          internal procedure is docs/legal/incident-response.md.
        </p>
        <p>
          Huntloop will also help with data-protection impact assessments and
          consultation with regulators where they concern its service.
        </p>
      </Section>

      {/* Art. 28(3)(g) */}
      <Section title="At the end">
        <p>
          A customer can export their workspace at any time and delete it
          from Settings. After a workspace is deleted, Huntloop keeps it for{" "}
          <Fact
            value={DECISIONS.deletedWorkspaceRetention}
            what="retention period for deleted workspaces"
            why="The code can purge deleted workspaces after a set number of days (at least 30) but does nothing unless the deployment sets WORKSPACE_PURGE_DAYS. The promise here and that setting must match."
          />{" "}
          so it can be recovered from a mistake, and then deletes it, unless
          the law requires otherwise. Backups age out on the hosting
          provider&rsquo;s schedule.
        </p>
        <p>
          A suppressed address survives deletion as a one-way hash, so an
          erased person cannot be contacted again by accident.
        </p>
      </Section>

      {/* Art. 28(3)(h) */}
      <Section title="Audits">
        <p>
          Huntloop will make available the information needed to show it
          meets this agreement, including answers to reasonable security
          questionnaires, and will allow audits by the customer or an
          auditor it appoints, on reasonable notice, at the customer&rsquo;s
          cost, no more than once a year unless a breach or a regulator
          requires otherwise.
        </p>
      </Section>

      <Section title="International transfers">
        <p>
          The data is hosted in Australia ({HOSTING.database}) and some
          sub-processors are in the United States. For transfers from the EU,
          the UK, Switzerland and other places with transfer rules:{" "}
          <Fact
            value={DECISIONS.transferMechanism}
            what="transfer mechanism (SCC modules and UK Addendum)"
            why="Australia has no EU adequacy decision. Customer to Huntloop is normally SCC Module 2; Huntloop to its sub-processors Module 3; the UK needs the IDTA or the UK Addendum."
          />
        </p>
      </Section>

      <Section title="Liability">
        <p>
          <Fact
            value={DECISIONS.liabilityCap}
            what="liability cap and carve-outs"
            why="Must be the same as, or deliberately different from, the Terms, and enforceable under the governing law."
          />
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Data Processing Agreement",
  alternates: { canonical: "/legal/dpa" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
