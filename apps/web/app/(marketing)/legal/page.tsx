import Link from "next/link";
import { LEGAL_PAGES, legalIsComplete } from "../../../lib/legal";
import { LegalPage } from "./LegalPage";

/**
 * The legal index: every document in one list, for a procurement reviewer
 * who wants all of them and for the footer's "All legal" link. Generated
 * from LEGAL_PAGES, so it cannot fall out of step with the set.
 */
export default function LegalIndexPage() {
  return (
    <LegalPage title="Legal" updated="6 December 2026">
      <ul className="divide-y divide-line-subtle border-y border-line-subtle">
        {LEGAL_PAGES.map((p) => (
          <li key={p.path} className="py-4">
            <Link href={p.path} className="hl-focusable rounded-sm text-body font-medium text-fg hover:text-brand-text">
              {p.title}
            </Link>
            <p className="mt-1 text-ui leading-prose text-fg-muted">{p.summary}</p>
          </li>
        ))}
      </ul>
    </LegalPage>
  );
}

export const metadata = {
  title: "Legal",
  alternates: { canonical: "/legal" },
  robots: legalIsComplete() ? undefined : { index: false, follow: false },
};
