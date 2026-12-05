import { DECISIONS, IDENTITY, legalIsComplete } from "../../../../lib/legal";
import { Fact, LegalPage, Section } from "../LegalPage";

/**
 * Security overview and vulnerability disclosure policy.
 *
 * Every measure listed is in docs/security/model.md with the file that
 * enforces it, and the honest gaps from that document's "Known gaps" are
 * stated here too: a security page that lists only strengths is the first
 * thing a security reviewer stops trusting. Change this page when that
 * document changes.
 */
export default function SecurityPage() {
  return (
    <LegalPage title="Security" updated="6 December 2026">
      <Section title="How customer data is kept apart">
        <p>
          Every workspace&rsquo;s data sits in the same database, separated by
          row-level security: the database itself refuses to return one
          workspace&rsquo;s rows to a member of another, whatever the
          application asks for. This is tested by trying to read across
          workspaces as an ordinary user in the automated test suite.
        </p>
      </Section>

      <Section title="What protects it">
        <ul className="ml-5 list-disc space-y-1.5">
          <li>All traffic is encrypted in transit (HTTPS, with HSTS).</li>
          <li>
            Mailbox and CRM access tokens are encrypted again by the
            application (AES-256-GCM) before they are stored, so a stolen
            database backup does not contain usable tokens.
          </li>
          <li>
            Sign-in is by one-time email link or Google. There are no
            passwords to steal. Two-step sign-in with an authenticator app is
            available, and once a person turns it on the database refuses a
            session that has not completed it.
          </li>
          <li>
            Every input is validated and bounded in size. Requests that make
            the server fetch a web page cannot reach private network
            addresses.
          </li>
          <li>
            Web pages read for research are treated as data and cannot cause
            the AI to send, delete or spend anything.
          </li>
          <li>
            Rate limits, monthly quotas and per-vendor budgets stop one
            account from running up costs or overwhelming a provider.
          </li>
          <li>
            Pages cannot be framed by other sites, and a Content Security
            Policy limits which scripts can run. The policy is currently in
            report-only mode while it is tuned.
          </li>
          <li>
            Administrators can see and export an activity log of what was done
            in their workspace.
          </li>
          <li>
            Restoring from backup is rehearsed with a written drill that
            checks the restored copy, so we know backups work.
          </li>
        </ul>
      </Section>

      <Section title="What we do not have yet">
        <p>
          Huntloop does not currently hold a SOC 2 report or an ISO 27001
          certificate. It does not yet offer single sign-on (SAML) or
          automated user provisioning (SCIM). We say so here rather than
          leaving you to find out in a questionnaire.
        </p>
      </Section>

      <Section title="Reporting a vulnerability">
        <p>
          If you think you have found a security problem, email{" "}
          <Fact
            value={IDENTITY.contactEmail}
            what="security contact address"
            why="Also published in /.well-known/security.txt, which stays offline until this address exists."
          />{" "}
          with enough detail to reproduce it. We will acknowledge your report,
          keep you told about what we are doing, and credit you if you want
          that.
        </p>
        <p>Please:</p>
        <ul className="ml-5 list-disc space-y-1.5">
          <li>test only against an account and workspace you own;</li>
          <li>
            not access, change or keep data that is not yours, and stop as soon
            as you see any;
          </li>
          <li>
            not run denial-of-service tests, spam, social engineering or
            physical attacks;
          </li>
          <li>give us reasonable time to fix a problem before you publish it.</li>
        </ul>
        <p>
          <Fact
            value={DECISIONS.safeHarbour}
            what="safe-harbour commitment for good-faith research"
            why="A promise not to pursue researchers who follow these rules is standard and encourages reporting, but its wording has legal effect under the governing law and has to be approved before it is published."
          />
        </p>
        <p>
          We do not currently run a paid bug bounty.
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Security",
  alternates: { canonical: "/legal/security" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
