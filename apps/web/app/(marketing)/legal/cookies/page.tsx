import { COOKIES, DEVICE_STORAGE, legalIsComplete } from "../../../../lib/legal";
import { LegalPage, LegalTable, Section } from "../LegalPage";

/**
 * Cookies and other device storage.
 *
 * The consent question, answered from the code: the ePrivacy rule (Article
 * 5(3), and PECR regulation 6 in the UK) requires consent for storing
 * anything on a device unless it is strictly necessary for a service the
 * person asked for. Every row here is a sign-in, a security value or a
 * choice the person made on the page, so no banner is shown. LEGAL-COOKIES in
 * scripts/audit.mjs keeps the cookie table in step with the code; if an
 * analytics or advertising cookie is ever added, this page and the absence of
 * a banner both stop being true, and that change needs a consent mechanism
 * first.
 */
export default function CookiesPage() {
  return (
    <LegalPage title="Cookies and device storage" updated="6 December 2026">
      <Section title="The short version">
        <p>
          Huntloop uses no analytics cookies, no advertising cookies and no
          third-party tracking on your device. Everything below either keeps
          you signed in and safe, or remembers a choice you made on the page.
          The law does not require consent for storage like that, so we do not
          show a consent banner.
        </p>
        <p>
          Our product analytics runs on our servers, not in your browser, and
          records only opaque identifiers and onboarding steps. Our error
          monitoring sets nothing on your device. Fonts are served from our
          own servers.
        </p>
      </Section>

      <Section title="Cookies">
        <LegalTable
          label="Cookies"
          head={["Cookie", "What it is for", "How long"]}
          rows={COOKIES.map((c) => [<span key="n" className="font-mono text-caption font-normal">{c.name}</span>, c.purpose, c.duration])}
        />
      </Section>

      <Section title="Other browser storage">
        <p>
          The application also keeps a few layout choices in your
          browser&rsquo;s own storage. They never leave your device.
        </p>
        <LegalTable
          label="Browser storage"
          head={["Key", "Where", "What it remembers"]}
          rows={DEVICE_STORAGE.map((s) => [<span key="k" className="font-mono text-caption font-normal">{s.key}</span>, s.kind, s.purpose])}
        />
      </Section>

      <Section title="The sign-in bot check">
        <p>
          Where it is switched on, the sign-in and sign-up forms include
          Cloudflare Turnstile, which checks that a person rather than a
          script is filling in the form. It runs in Cloudflare&rsquo;s own
          frame for security purposes only. It is listed with what it receives
          on the sub-processor page.
        </p>
      </Section>

      <Section title="Controlling it">
        <p>
          You can clear or block cookies in your browser&rsquo;s settings.
          Blocking the sign-in cookie means you cannot sign in; blocking the
          others only means Huntloop forgets your choices.
        </p>
      </Section>
    </LegalPage>
  );
}

export const metadata = {
  title: "Cookies and device storage",
  alternates: { canonical: "/legal/cookies" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
