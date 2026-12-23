import "./glow.css";
import "./footer.css";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark, Button, ThemeToggle } from "@huntloop/ui";
import { VERSION } from "../../../lib/changelog.generated";
import { contactOpen } from "../../../lib/contact";
import { LEGAL_PAGES, legalIsComplete } from "../../../lib/legal";
import type { ContinueTarget } from "../../../lib/data/destination";
import type { UseCase } from "../for/use-cases";
import { MobileNav } from "../MobileNav";

/**
 * The public site's one header and one footer.
 *
 * ── Why one ──────────────────────────────────────────────────────────────
 *
 * Until December 2026 the home page had its own header and footer, and the
 * use-case, comparison, find, changelog and legal pages each typed a header
 * of their own: a narrower bar, no section links, "Start free" where the
 * home page said "Create a workspace", and on four of them no footer at
 * all, so a reader who finished a comparison reached a dead end. Brand
 * recognition is repetition: the same mark, the same words for the same
 * action, in the same place on every page.
 *
 * Tailwind only, so it does not depend on the home page's `.hm` styles.
 */

/** The site's width: the home page's 1328 measure with its 16 / 44 gutters. */
export const SITE_FRAME = "mx-auto w-full max-w-[1328px] px-4 min-[700px]:px-11";

/** The one call to action, word for word, on every page. */
export const CREATE = "Create a workspace";

/** A home page section the header and footer link to, or (a path) a page of its own. */
export type SiteSection = { readonly hash: string; readonly label: string };

const SECTIONS: readonly SiteSection[] = [
  { hash: "#how", label: "How it works" },
  { hash: "#features", label: "What it does" },
  { hash: "#faq", label: "FAQ" },
  /* A page of its own since the home page's third pass (8 Dec 2026). */
  { hash: "/for", label: "Who it's for" },
];

/**
 * Kept in step with `for/use-cases.ts` by the `satisfies` below: the footer
 * is the one place on the site that links these pages, and a page in the
 * sitemap that nothing links to is one search engines treat as orphaned.
 */
const USE_CASES = [
  { slug: "founder-led-sales", title: "Founder-led sales" },
  { slug: "outbound-teams", title: "Outbound teams" },
  { slug: "agencies", title: "Agencies and consultants" },
  { slug: "account-based", title: "Account-based" },
] as const satisfies readonly { slug: UseCase["slug"]; title: string }[];

/** On the home page a section link is an in-page anchor; elsewhere it goes home first. */
const sectionHref = (home: boolean, hash: string) => (hash.startsWith("/") ? hash : home ? hash : `/${hash}`);

function Logo({ home }: { home: boolean }) {
  return (
    <a
      href={home ? "#top" : "/"}
      aria-label={home ? "Huntloop, back to the top" : "Huntloop home"}
      className="hl-focusable flex items-center gap-[9px] self-start rounded-sm text-section font-semibold tracking-heading text-fg"
    >
      <BrandMark className="size-[26px]" />
      Huntloop
    </a>
  );
}

/** `sections`: a home page with other sections (the v2 preview) links to its own. */
export function SiteHeader({
  next = null,
  home = false,
  sections = SECTIONS,
}: {
  next?: ContinueTarget | null;
  home?: boolean;
  sections?: readonly SiteSection[];
}) {
  const links = sections.map((s) => ({ href: sectionHref(home, s.hash), label: s.label }));
  return (
    <header className="sticky top-0 z-(--hl-z-sticky) h-[56px] border-b border-line-subtle bg-panel/82 backdrop-blur-[16px] backdrop-saturate-[1.6]">
      {/* Three columns, the outer two equal: the links sit in the centre of
          the screen whatever the widths of the logo and the actions. */}
      <div className={`${SITE_FRAME} grid h-full grid-cols-[1fr_auto_1fr] items-center gap-4`}>
        <div className="flex">
          <Logo home={home} />
        </div>
        <nav aria-label="Main" className="hidden items-center gap-7 text-body text-fg-secondary lg:flex">
          {links.map((s) => (
            <a key={s.href} href={s.href} className="hl-focusable rounded-sm transition-colors hover:text-fg">
              {s.label}
            </a>
          ))}
        </nav>
        <div className="col-start-3 flex items-center justify-end gap-2 sm:gap-4">
          <ThemeToggle className="max-lg:hidden" />
          <MobileNav links={next ? links : [...links, { href: "/login", label: "Sign in" }]} />
          {next ? (
            <Button look="site" variant="primary" size="lg" href={next.href} linkComponent={Link} className="hl-glow h-10 px-4 text-body">
              {next.label}
            </Button>
          ) : (
            <>
              <Link
                href="/login"
                className="hl-focusable rounded-sm text-body text-fg-secondary transition-colors hover:text-fg max-lg:hidden"
              >
                Sign in
              </Link>
              <Button look="site" variant="primary" size="lg" href="/signup" linkComponent={Link} className="hl-glow h-10 px-4 text-body">
                <span className="max-sm:hidden">{CREATE}</span>
                <span className="sm:hidden">Sign up</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function FooterColumn({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-3">
      <p className="mb-1 font-semibold text-fg">{label}</p>
      {children}
    </nav>
  );
}

const footerLink = "hl-focusable self-start rounded-sm text-fg-secondary transition-colors hover:text-fg";

/**
 * The footer, in the home page's design (owner, 9 Dec 2026): the hero's
 * solid ground, no glow and no rules, edges on the sections' edges. The
 * mark and one line on the left with the "what's new" link, the link
 * columns on the right, and the wordmark set huge and fading into the ground below.
 */
export function SiteFooter({ home = false, sections = SECTIONS }: { home?: boolean; sections?: readonly SiteSection[] }) {
  return (
    <footer className="hl-foot relative overflow-hidden">
      <div className={`${SITE_FRAME} hl-foot-frame relative pt-14 pb-6 sm:pt-16`}>
        <div className="grid gap-12 text-ui lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
          <div className="flex max-w-[360px] flex-col items-start gap-5">
            <Logo home={home} />
            <p className="text-body text-fg-secondary">
              Know who needs you before you reach out. Every reason dated and sourced, every message yours to approve.
            </p>
            <Link href="/changelog" className="hl-foot-new hl-focusable group rounded-sm" data-testid="footer-version">
              <span aria-hidden className="hl-foot-dot" />
              <span className="text-fg">See what’s new in Huntloop</span>
              <span className="text-fg-muted transition-colors group-hover:text-fg-secondary">
                v{VERSION} · Changelog <span aria-hidden>↗</span>
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-flow-col sm:grid-cols-none sm:auto-cols-[minmax(150px,1fr)] lg:auto-cols-[170px]">
          <FooterColumn label="Product">
            {sections.map((s) => (
              <a key={s.hash} href={sectionHref(home, s.hash)} className={footerLink}>
                {s.label}
              </a>
            ))}
            <Link href="/compare/list-tools" className={footerLink}>
              Compared to a list tool
            </Link>
            <Link href="/compare/ai-sdr" className={footerLink}>
              Compared to an AI SDR
            </Link>
          </FooterColumn>
          <FooterColumn label="Use cases">
            {USE_CASES.map((u) => (
              <Link key={u.slug} href={`/for/${u.slug}`} className={footerLink}>
                {u.title}
              </Link>
            ))}
          </FooterColumn>
          <FooterColumn label="Company">
            {/* Only while a message can reach somebody (lib/contact.ts). */}
            {contactOpen() && (
              <Link href="/contact" className={footerLink}>
                Contact
              </Link>
            )}
            <Link href="/login" className={footerLink}>
              Sign in
            </Link>
            <Link href="/signup" className={footerLink}>
              Create an account
            </Link>
          </FooterColumn>
          {/* The legal pages appear here only once every fact in
              `lib/legal.ts` is supplied. A footer link is what publishing
              means to a reader, and linking a draft would read as a claim
              that we have a policy in force. */}
          {legalIsComplete() && (
            <FooterColumn label="Legal">
              {LEGAL_PAGES.filter((p) => p.footer).map((p) => (
                <Link key={p.path} href={p.path} className={footerLink}>
                  {p.label}
                </Link>
              ))}
              <Link href="/legal" className={footerLink}>
                All legal
              </Link>
            </FooterColumn>
          )}
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between gap-4 text-ui text-fg-muted">
          <p>© {new Date().getFullYear()} Huntloop</p>
          {/* The header drops its toggle on phones; this one is always there. */}
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}

/**
 * A content page of the public site: the header, a reading column, the
 * footer. The column is 880 (760 for documents), centred under the 1328
 * header, because a page of prose is read, not scanned.
 */
export function SitePage({
  next = null,
  narrow = false,
  children,
}: {
  next?: ContinueTarget | null;
  /** 760 for documents (legal, changelog); 880 for the use-case and comparison pages. */
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteHeader next={next} />
      <main id="main" className={`mx-auto w-full flex-1 px-4 py-12 sm:px-6 sm:py-14 ${narrow ? "max-w-[760px]" : "max-w-[880px]"}`}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
