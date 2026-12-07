import { DECISIONS, HOSTING, PROCESSORS, legalIsComplete } from "../../../../lib/legal";
import { Fact, LegalPage, LegalTable, Section } from "../LegalPage";

/**
 * The sub-processor list, on its own page because customers' procurement
 * teams ask for it by that name and the DPA has to point at a URL.
 *
 * Generated from PROCESSORS in lib/legal.ts, which LEGAL-PROC in
 * scripts/audit.mjs checks against the code: every row's evidence file must
 * exist, and every provider adapter and outbound email service must have a
 * row. So this page is as current as the code it describes.
 */
export default function SubprocessorsPage() {
  const when = { always: "Always", optional: "Where enabled", "customer-connected": "Only if you connect it" } as const;

  return (
    <LegalPage title="Sub-processors" updated="7 December 2026">
      <Section title="Where your data is hosted">
        <p>
          The database is {HOSTING.database}. The application runs on{" "}
          {HOSTING.functions}. The services below may process personal data in
          other countries, mostly the United States.
        </p>
        <p>
          Personal data from the EU, the UK and other places with transfer
          rules leaves those places under:{" "}
          <Fact
            value={DECISIONS.transferMechanism}
            what="international transfer mechanism"
            why="Australia and the US do not have a general EU adequacy decision (US companies can be covered individually by the EU–US Data Privacy Framework). The usual answer is the EU Standard Contractual Clauses with the UK Addendum, signed with each processor. Which ones are in place has to be checked against the signed agreements."
          />
        </p>
      </Section>

      <Section title="The list">
        <p>
          Complete, and checked against the integrations in the software.
          &ldquo;Where enabled&rdquo; means the service runs only where the
          deployment is configured for it. &ldquo;Only if you connect it&rdquo;
          means nothing happens until a customer authorises it.
        </p>
        <LegalTable
          label="Sub-processors"
          head={["Service", "What it does", "What it receives", "When"]}
          rows={PROCESSORS.map((p) => [p.name, p.purpose, p.data, when[p.when]])}
        />
      </Section>

      <Section title="Changes to this list">
        <p>
          <Fact
            value={DECISIONS.subprocessorNotice}
            what="notice period and objection process for new sub-processors"
            why="The GDPR (Article 28(2)) lets customers object to a new sub-processor, so they have to be told in advance. Commonly 30 days, by email and on this page."
          />
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Sub-processors",
  alternates: { canonical: "/legal/subprocessors" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
