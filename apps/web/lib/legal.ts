/**
 * The legal surface, and the facts it is missing.
 *
 * ── Why this file exists rather than three Markdown pages ────────────────
 *
 * The design audit found no Privacy Policy, no Terms, no Acceptable Use
 * Policy, no contact address and no business identity anywhere in the
 * product — while the application stores names, email addresses, phone
 * numbers and employers for people who are not its users, acquired from a
 * data broker, and emails them. That is GDPR Article 14 processing, which
 * carries an affirmative duty to inform, and there was no document that
 * could have discharged it.
 *
 * Most of what those documents have to say is *knowable from this
 * repository*: which processors receive what, exactly which fields are
 * stored, how retention works, how erasure works, which cookies exist. That
 * part is written here and is true, checked against the code.
 *
 * The rest is not knowable from here and must not be guessed. A policy
 * naming an invented company, address or jurisdiction would be worse than no
 * policy: it would be a false statement of fact on a page whose entire
 * purpose is to make true ones.
 *
 * ── The mechanism ───────────────────────────────────────────────────────
 *
 * Every unknown is a `PENDING` entry rather than a plausible string. The
 * pages render each one as a visible `REQUIRES LEGAL REVIEW` block instead of
 * prose, `legalIsComplete()` reports whether any remain, and two things key
 * off it:
 *
 *   · `app/robots.ts` keeps the pages out of the index while incomplete.
 *   · The marketing footer links to them only once they are complete.
 *
 * So the pages are reviewable and testable today and cannot be quietly
 * published half-written. `LEGAL-LINK` in `scripts/audit.mjs` fails the build
 * if that relationship is ever broken the other way — pages linked or indexed
 * while placeholders remain.
 *
 * Filling these in is the whole job: replace the `PENDING` values, and the
 * pages become indexable and linked with no other change.
 */

/** A fact only the business can supply. Rendered as a visible gap. */
export const PENDING = null;

export interface LegalIdentity {
  /** Registered company name, e.g. "Huntloop Ltd". */
  entityName: string | null;
  /** Registered office address, as it appears on the register. */
  registeredAddress: string | null;
  /** Company/registration number, if the jurisdiction issues one. */
  registrationNumber: string | null;
  /** Country or state whose law governs the terms. */
  jurisdiction: string | null;
  /** Where a person sends a data-protection request. */
  privacyContactEmail: string | null;
  /** General contact, for the footer, CAN-SPAM identification and `/.well-known/security.txt`. */
  contactEmail: string | null;
  /**
   * EU/UK representative under GDPR Art. 27, where required.
   * Null is a legitimate final answer here — not every controller needs one —
   * so this one is excluded from the completeness check and carries its own
   * explicit `art27Required` decision instead.
   */
  euRepresentative: string | null;
  /** Whether Art. 27 was assessed. Null means nobody has decided yet. */
  art27Required: boolean | null;
  /**
   * The lawful basis relied on for prospect data. Almost always legitimate
   * interests, which requires a documented balancing test — so this records
   * the decision, not a guess at it.
   */
  prospectLawfulBasis: string | null;
}

export const IDENTITY: LegalIdentity = {
  entityName: PENDING,
  registeredAddress: PENDING,
  registrationNumber: PENDING,
  jurisdiction: PENDING,
  privacyContactEmail: PENDING,
  contactEmail: PENDING,
  euRepresentative: PENDING,
  art27Required: PENDING,
  prospectLawfulBasis: PENDING,
};

/**
 * The fields that must be filled before anything is published.
 *
 * `euRepresentative` is not here on purpose — see its comment.
 * `art27Required` is, because "we have not decided" is not a publishable
 * state even though "no representative needed" is.
 */
const REQUIRED: (keyof LegalIdentity)[] = [
  "entityName",
  "registeredAddress",
  "jurisdiction",
  "privacyContactEmail",
  "contactEmail",
  "art27Required",
  "prospectLawfulBasis",
];

/**
 * Decisions a lawyer has to make, as opposed to facts the business already
 * knows. Added in December 2026 with the DPA, sub-processor, AI and security
 * pages, which cannot be put in force without them.
 *
 * Every field is required. Each one carries a suggestion in its comment for
 * whoever drafts the answer; the suggestion is a starting point for that
 * conversation and never a value this file supplies by itself.
 */
export interface LegalDecisions {
  /**
   * Which countries Huntloop is sold in and whose residents it will hold data
   * about. Decides which laws in docs/legal/markets.md actually apply.
   */
  targetMarkets: string | null;
  /**
   * The cap on each party's liability in the Terms and the DPA, and what is
   * carved out of it. Commonly fees paid in the previous 12 months, with
   * data-protection breaches sometimes on a separate, higher cap.
   */
  liabilityCap: string | null;
  /**
   * How personal data lawfully leaves the EU, UK and other restricted
   * territories for Australia (where it is hosted) and the US (where most
   * sub-processors are). Usually the EU Standard Contractual Clauses
   * (Module 2 controller-to-processor and Module 3 processor-to-processor)
   * with the UK Addendum. Australia has no EU adequacy decision.
   */
  transferMechanism: string | null;
  /**
   * How fast Huntloop tells a customer about a personal-data breach affecting
   * their workspace. Customers under the GDPR have 72 hours to tell their
   * regulator, so processors usually promise 24–48 hours.
   */
  breachNoticeToCustomers: string | null;
  /**
   * How much notice customers get before a new sub-processor is added, and
   * how they object. Commonly 30 days, by email and on the sub-processor page.
   */
  subprocessorNotice: string | null;
  /**
   * Whether recipients must be told that a message was drafted with AI. No
   * law in the EU, UK or US states examined imposed this on one-to-one
   * business email as of December 2026 (the EU AI Act's Article 50 is aimed at
   * chatbots, synthetic media and published text), but some customers and some
   * future rules may expect it. This records the decision either way.
   */
  aiDraftDisclosure: string | null;
  /**
   * How long Huntloop keeps a deleted workspace before removing it, stated as
   * a number of days. The code has a recovery period; the published promise
   * has to match it and be one a lawyer is willing to stand behind.
   */
  deletedWorkspaceRetention: string | null;
  /**
   * The safe-harbour sentence on the security page: that Huntloop will not
   * pursue a researcher who follows the disclosure rules in good faith. The
   * usual model is disclose.io's core terms. Its wording has legal effect.
   */
  safeHarbour: string | null;
}

export const DECISIONS: LegalDecisions = {
  targetMarkets: PENDING,
  liabilityCap: PENDING,
  transferMechanism: PENDING,
  breachNoticeToCustomers: PENDING,
  subprocessorNotice: PENDING,
  aiDraftDisclosure: PENDING,
  deletedWorkspaceRetention: PENDING,
  safeHarbour: PENDING,
};

/** Which required facts are still missing. Empty means ready to publish. */
export function missingLegalFacts(): (keyof LegalIdentity | keyof LegalDecisions)[] {
  const identity = REQUIRED.filter((key) => IDENTITY[key] === null || IDENTITY[key] === undefined);
  const decisions = (Object.keys(DECISIONS) as (keyof LegalDecisions)[]).filter(
    (key) => DECISIONS[key] === null || DECISIONS[key] === undefined,
  );
  return [...identity, ...decisions];
}

export function legalIsComplete(): boolean {
  return missingLegalFacts().length === 0;
}

/**
 * Where the data physically lives. Read from `apps/web/vercel.json` (functions
 * in `syd1`) and docs/operations/deployment.md (Supabase in `ap-southeast-2`).
 * If either moves, this line moves in the same change — the transfer section
 * of the privacy notice and the DPA both depend on it.
 */
export const HOSTING = {
  database: "Supabase, AWS ap-southeast-2 (Sydney, Australia)",
  functions: "Vercel, syd1 (Sydney, Australia)",
  evidence: "apps/web/vercel.json",
} as const;

export interface LegalPageEntry {
  path: string;
  title: string;
  /** The footer's short label. */
  label: string;
  /** One line for the legal index page. */
  summary: string;
  /** The footer shows the first few; the rest are reached from /legal. */
  footer: boolean;
}

/**
 * Every public legal page, in one place.
 *
 * robots.ts, the footer, the request guard and `scripts/audit.mjs` all read
 * this list, so a page added here is gated, linked and checked with no other
 * change — and a page left off it fails LEGAL-PAGES in the audit.
 */
export const LEGAL_PAGES: LegalPageEntry[] = [
  { path: "/privacy", label: "Privacy", title: "Privacy Policy", summary: "What we hold about users and about the people they contact, where it comes from and who sees it", footer: true },
  { path: "/terms", label: "Terms", title: "Terms of Service", summary: "The agreement between a customer and Huntloop", footer: true },
  { path: "/acceptable-use", label: "Acceptable use", title: "Acceptable Use Policy", summary: "What Huntloop may not be used for, and what happens if it is", footer: true },
  { path: "/legal/dpa", label: "DPA", title: "Data Processing Agreement", summary: "Huntloop's commitments as a processor of the personal data in a customer's workspace", footer: true },
  { path: "/legal/subprocessors", label: "Sub-processors", title: "Sub-processors", summary: "Every service that receives personal data, what it receives and where", footer: true },
  { path: "/legal/cookies", label: "Cookies", title: "Cookies and device storage", summary: "Every cookie and browser-storage key the application uses, and why there is no consent banner", footer: false },
  { path: "/legal/ai", label: "AI", title: "How Huntloop uses AI", summary: "Which tasks use an AI model, what is sent, what is never automated and how outputs are labelled", footer: false },
  { path: "/legal/security", label: "Security", title: "Security", summary: "How the product is protected, and how to report a vulnerability", footer: true },
  { path: "/legal/data-requests", label: "Data requests", title: "Data requests", summary: "How anyone, user or not, can see, correct, stop or delete what Huntloop holds about them", footer: false },
];

/* ── What the code actually does, which is the checkable half ───────────── */

export interface Processor {
  name: string;
  purpose: string;
  /** What leaves this system. Written from the adapter, not from a brochure. */
  data: string;
  /** Where in the repository this can be verified. */
  evidence: string;
  /** Whether it is always active or only when a customer connects it. */
  when: "always" | "optional" | "customer-connected";
}

/**
 * The sub-processor list.
 *
 * Each row was read off the integration rather than off a vendor page, and
 * `evidence` names the file so a reviewer can check the claim rather than
 * trust it. Two of these — PostHog and Sentry — were running in production
 * and disclosed nowhere, which is the finding this list closes.
 */
export const PROCESSORS: Processor[] = [
  {
    name: "Supabase",
    purpose: "Database, authentication and file storage",
    data: "All application data, and your email address as your sign-in identity",
    evidence: "packages/db",
    when: "always",
  },
  {
    name: "Vercel",
    purpose: "Application hosting",
    data: "All request traffic, including IP addresses in server logs",
    evidence: "apps/web/vercel.json",
    when: "always",
  },
  {
    name: "Anthropic",
    purpose: "The AI tasks: qualification, research, why-now, drafting",
    data: "Company websites and public pages, your customer profile and product descriptions, and the context a draft is written from",
    evidence: "packages/ai/src/client.ts",
    when: "always",
  },
  {
    name: "PostHog",
    purpose: "Product analytics, limited to the onboarding funnel",
    data: "An opaque user id, an opaque workspace id, which onboarding step, how long it took, and why something was refused. No email addresses, no company names, no URLs you pasted, no customer profile text. The property set is a closed type",
    evidence: "apps/web/lib/analytics.ts",
    when: "optional",
  },
  {
    name: "Sentry",
    purpose: "Error monitoring",
    data: "Exception messages and stack traces. Personally identifying data is switched off (`sendDefaultPii: false`) and Session Replay is disabled",
    evidence: "apps/web/sentry.server.config.ts",
    when: "optional",
  },
  {
    name: "Apollo",
    purpose: "Company and contact search and enrichment",
    data: "Your search criteria. Returns third-party personal data into your workspace",
    evidence: "packages/providers/src/adapters/apollo.ts",
    when: "optional",
  },
  {
    name: "Hunter",
    purpose: "Email address discovery",
    data: "A company domain and a person's name",
    evidence: "packages/providers/src/adapters/hunter.ts",
    when: "optional",
  },
  {
    name: "ZeroBounce",
    purpose: "Email address verification",
    data: "One email address per check",
    evidence: "packages/providers/src/adapters/zerobounce.ts",
    when: "optional",
  },
  {
    name: "Firecrawl",
    purpose: "Rendering public web pages that are built in the browser, when Huntloop cannot read them directly. Never pages behind a login, and never a site that refuses automated reading",
    data: "The address of the public page, which can show which companies a workspace is researching. Processed in the United States",
    evidence: "packages/providers/src/adapters/firecrawl.ts",
    when: "optional",
  },
  {
    name: "Exa",
    purpose: "Plain-language web search for companies that match a saved search, as candidates Huntloop then reads on their own sites. Never people search",
    data: "A description of the kind of company a workspace is looking for, built from its profile, and domains to leave out. No personal data. Processed in the United States",
    evidence: "packages/providers/src/adapters/exa.ts",
    when: "optional",
  },
  {
    name: "Google (Gmail) / Microsoft (Outlook)",
    purpose: "Sending your outreach and syncing replies",
    data: "Message content and recipient addresses, through your own mailbox, under OAuth you grant and can revoke",
    evidence: "packages/jobs/src/mailbox",
    when: "customer-connected",
  },
  {
    name: "HubSpot",
    purpose: "CRM sync",
    data: "Company name, domain, industry, headcount; contact email and name; three custom deal properties",
    evidence: "packages/crm/src/hubspot.ts",
    when: "customer-connected",
  },
  {
    name: "Inngest",
    purpose: "Driving the job queue, where Vercel Cron is not used",
    data: "Job identifiers only. The queue itself is in your Postgres",
    evidence: "apps/web/app/api/inngest/route.ts",
    when: "optional",
  },
  {
    name: "Resend",
    purpose: "Huntloop's own email: invitations, join requests, the daily digest and messages from the contact page. Never prospect outreach, which goes from your own mailbox",
    data: "The recipient's address, the subject and the body of that email. For the contact page, the address and the message you typed",
    evidence: "packages/jobs/src/email/resend.ts",
    when: "optional",
  },
  {
    name: "Cloudflare (Turnstile)",
    purpose: "The bot check on the sign-in and sign-up forms",
    data: "Your IP address and the browser signals Cloudflare reads to tell a person from a script, while the form is open",
    evidence: "apps/web/app/(auth)/Turnstile.tsx",
    when: "optional",
  },
];

export interface CookieRow {
  name: string;
  purpose: string;
  duration: string;
  /**
   * Files that write it. LEGAL-COOKIES in scripts/audit.mjs fails when a file
   * writes a cookie and no row names that file.
   */
  evidence: string[];
}

/**
 * Every cookie the application sets.
 *
 * Each one is strictly necessary or remembers a choice the person made on the
 * page, which is why this product needs no consent banner: there is no
 * analytics or advertising storage on the device at all. PostHog runs
 * server-side and Sentry sets no cookies. Cloudflare Turnstile, where it is
 * switched on, runs a security check inside its own frame and is listed as a
 * sub-processor rather than here.
 *
 * Until December 2026 this list had four rows while the code set seven
 * cookies: `hl-vision`, `hl_seen_*` and `hl-project-*` were missing. The audit check
 * exists so that cannot recur silently.
 */
export const COOKIES: CookieRow[] = [
  {
    name: "Supabase auth session",
    purpose: "Keeps you signed in. Without it there is no way to be logged in at all",
    duration: "Until you sign out or it expires",
    evidence: [
      "apps/web/proxy.ts",
      "apps/web/app/(auth)/actions.ts",
      "apps/web/app/auth/callback/route.ts",
      "apps/web/app/auth/signout/route.ts",
      "apps/web/lib/data/source.ts",
      "packages/db/src/server.ts",
    ],
  },
  {
    name: "hl-theme",
    purpose: "Remembers light, dark or system, so the page does not flash the wrong one",
    duration: "Persistent, until changed",
    evidence: ["packages/ui/src/components/ThemeToggle.tsx", "apps/web/lib/theme.ts"],
  },
  {
    name: "hl-last-org",
    purpose: "Sends you back to the workspace you used last instead of a chooser",
    duration: "Persistent, until changed",
    evidence: ["apps/web/app/(onboarding)/welcome/actions.ts"],
  },
  {
    name: "__Host-hl_mailbox_oauth",
    purpose: "A one-time value that stops a forged mailbox-connection callback",
    duration: "Minutes: deleted as soon as the connection completes",
    evidence: [
      "apps/web/app/api/mailboxes/[provider]/shared.ts",
      "apps/web/app/api/mailboxes/[provider]/start/route.ts",
      "apps/web/app/api/mailboxes/[provider]/callback/route.ts",
    ],
  },
  {
    name: "hl_mailbox_notice",
    purpose: "Whether connecting your mailbox worked, shown once on the next page",
    duration: "One minute",
    evidence: ["apps/web/lib/mailbox-notice.ts"],
  },
  {
    name: "hl-vision",
    purpose: "Remembers the colour-vision palette you chose, so charts and status colours stay readable for you",
    duration: "One year",
    evidence: ["packages/ui/src/components/VisionPreference.tsx"],
  },
  {
    name: "hl_seen_<workspace>",
    purpose: "When you last opened a workspace's home screen, so it can show what changed since",
    duration: "One year",
    evidence: ["apps/web/app/(app)/[org]/dashboard/MarkSeen.tsx"],
  },
  {
    name: "hl-project-<workspace>",
    purpose: "Which project you have selected inside a workspace",
    duration: "One year",
    evidence: ["apps/web/app/(app)/[org]/settings/projects/actions.ts"],
  },
];

export interface StorageRow {
  key: string;
  kind: "localStorage" | "sessionStorage";
  purpose: string;
}

/**
 * Browser storage that is not a cookie. The ePrivacy rule on device storage
 * (Article 5(3)) covers these too, so they are disclosed the same way. Every
 * one remembers a layout choice the person made, never anything about them,
 * and none is read by a server, except Loop's appearance, which is also
 * saved to the person's own account so it follows them to other devices.
 */
export const DEVICE_STORAGE: StorageRow[] = [
  { key: "hl:assistant-width", kind: "localStorage", purpose: "The width you dragged the assistant panel to" },
  { key: "hl:assistant-thread", kind: "localStorage", purpose: "Which assistant conversation was open, so it reopens" },
  { key: "hl:assistant-open", kind: "localStorage", purpose: "Whether the assistant panel was open" },
  { key: "hl:sidebar-panel", kind: "localStorage", purpose: "Whether the sidebar was collapsed" },
  { key: "Dismissed dashboard cards", kind: "localStorage", purpose: "That you closed a tip card, so it stays closed" },
  { key: "hl:loop", kind: "localStorage", purpose: "How Loop, the mascot, appears (full, reduced, paused, static or hidden), its corner and tips. Also kept with your account so it follows you to other devices" },
  { key: "hl:loop-tip:*", kind: "sessionStorage", purpose: "That a page's one-line tip was shown this session" },
  { key: "Onboarding progress", kind: "sessionStorage", purpose: "How far through setup you got, for the progress bar" },
];

/**
 * The personal data this product holds about people who are not its users.
 *
 * Read off `0003_companies_opportunities.sql` and the contact tables. This is
 * the list an Article 14 notice has to contain, and the reason a generic
 * SaaS privacy policy would not have served.
 */
export const PROSPECT_FIELDS: string[] = [
  "Name",
  "Job title and seniority",
  "Employer, and that company's public attributes",
  "Business email address, with the provider's own confidence in it",
  "Business phone number, where a provider returned one",
  "Public evidence about their employer, each item stored with the URL it was read from",
  "Inferences Huntloop drew, a fit score and a reason, each labelled as an inference rather than as a fact",
];
