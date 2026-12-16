/**
 * The home page's help: questions people ask, grouped by what they are doing.
 *
 * Every answer describes the product as the code has it (COMMAND.md, the
 * capability catalogue in brochure/catalogue.mjs). An answer that would need
 * a fact we do not have says so rather than guessing. `live` is the page's
 * LIVE flag: until research and sending run in production, the answers that
 * depend on them say that they are built and not switched on.
 */
/** `top`: one of the questions shown first, before any search or topic. */
export type HelpItem = { topic: string; q: string; a: string; top?: boolean };

export const HELP_TOPICS = [
  "Getting started",
  "Finding companies",
  "Evidence and research",
  "Scores and priorities",
  "Outreach and email",
  "Replies and daily work",
  "Teams",
  "Connections",
  "Privacy and security",
  "Plans and availability",
  "Exchange",
] as const;

export function helpItems(live: boolean): HelpItem[] {
  const notYet = live ? "" : " It is built and tested, and not switched on yet.";
  return [
    /* ── Getting started ── */
    { topic: "Getting started", top: true, q: "What is Huntloop?", a: "A tool for businesses that sell to businesses. It finds companies that fit what you sell, records a dated reason to contact each one with its source, scores them, and drafts a first message that cites that evidence. A person approves what goes out." },
    { topic: "Getting started", q: "Who is it for?", a: "Founders who sell, account executives and sales development teams, marketing and revenue operations, and agencies that find clients for others." },
    { topic: "Getting started", top: true, q: "How do I start?", a: "Create a workspace with your email address. Guided setup asks about your role and your company, drafts your product and ideal customer profile from your website, suggests sources to watch, and runs a first search. You can stop and resume it on any device." + notYet },
    { topic: "Getting started", q: "Do I need a password?", a: "No. You sign in with a link sent to your email. You can add a second step with an authenticator app under Settings → You." },
    { topic: "Getting started", q: "Can I use it on my own, without a team?", a: "Yes. A one-person workspace works the same way, and you can invite teammates later." },
    { topic: "Getting started", q: "Can I bring my own list of accounts?", a: "Yes. Import companies and contacts from a CSV file. Huntloop shows a preview before anything is saved, then researches those companies and watches them for signals." },

    /* ── Finding companies ── */
    { topic: "Finding companies", q: "How does Huntloop find companies?", a: "Two ways. It searches business databases with your ideal customer profile, on demand or on a schedule, and it watches news, blogs, job boards, funding feeds and pages you choose for events that suggest a need." + notYet },
    { topic: "Finding companies", q: "What is an ideal customer profile?", a: "A description of the companies you want to sell to: segments, sizes, regions, the events that matter, and who to exclude. You can keep several, linked to different products, and each keeps a version history." },
    { topic: "Finding companies", q: "What if my profile asks for something a data source cannot search?", a: "Huntloop tells you which criteria the source could not apply, instead of silently dropping them." },
    { topic: "Finding companies", q: "Will it flood me with companies?", a: "No. Discovery pauses when your review backlog reaches the limit you set, so it never finds more than your team can work." },
    { topic: "Finding companies", q: "How many companies will it find each week?", a: "That depends on your market, your customer profile and the sources you connect, so Huntloop does not promise a number. In a narrow market some weeks bring no new reason at all, and Huntloop shows nothing rather than padding the list." + notYet },
    { topic: "Finding companies", q: "Can I check one company by hand?", a: "Yes. Research a company reads a single company's website and tells you whether it fits, with the evidence." },
    { topic: "Finding companies", q: "How does it find the right person and their address?", a: "It finds people at the company by role, ranks them against the buyer personas you set, finds a work address and verifies it before use. Guessed and placeholder addresses are refused." },

    /* ── Evidence and research ── */
    { topic: "Evidence and research", top: true, q: "Where does the data come from?", a: "Company websites, public job boards, feeds you choose, your own files, and licensed data providers once they are connected. Every fact carries its source." },
    { topic: "Evidence and research", q: "What is the difference between a fact, an inference and an unknown?", a: "A fact was observed at a source, with a link. An inference was concluded from evidence, with a confidence. An unknown was looked for and not established. Huntloop never shows one as another." },
    { topic: "Evidence and research", q: "What is a buying signal?", a: "A dated event that may mean a company needs you now: an acquisition, funding, a launch, a new leader, a system change, a partnership, a new market, a new rule, a public incident, hiring, and similar. Old signals expire, so stale evidence stops counting." },
    { topic: "Evidence and research", q: "What does \"why now\" mean?", a: "For each opportunity, a short explanation of why the timing matters, written only from evidence on file and dated when it was written." },
    { topic: "Evidence and research", q: "Why does it suggest this company and this person?", a: "Every opportunity says which parts of your customer profile the company matched, what changed and when, and how the person fits the buyer you described. Each fact has its source. A conclusion is marked as one, and what could not be established is listed as unknown." },
    { topic: "Evidence and research", q: "Can the AI make things up?", a: "A claim that cites no supplied evidence fails validation and is left out. Quoted excerpts are checked against the page they came from, and web content is treated as untrusted input." },

    /* ── Scores and priorities ── */
    { topic: "Scores and priorities", q: "How is an opportunity scored?", a: "On eight named dimensions, such as profile fit, problem severity, trigger strength and freshness. Each is shown, and one that could not be measured stays Unknown rather than counting as zero." },
    { topic: "Scores and priorities", top: true, q: "Does a high score mean they will buy?", a: "No. It means they fit and there is recent evidence. What cannot be measured stays Unknown." },
    { topic: "Scores and priorities", q: "What do Hot, Warm, Watch and Ignore mean?", a: "Hot: strong fit, a real problem and a recent trigger. Warm: good fit with a weaker trigger. Watch: possible fit, limited evidence. Ignore: poor fit, kept for reference. Each priority carries a written reason." },
    { topic: "Scores and priorities", q: "Can I change a priority I disagree with?", a: "Yes. Override it; Huntloop keeps your correction and the original. You can also write rules that adjust a score, exclude a company or set a minimum priority, and preview a rule before turning it on." },
    { topic: "Scores and priorities", top: true, q: "Does Huntloop get better over time?", a: "It is built to, and to show you whether it has. A weekly analysis reads your outcomes and corrections and proposes changes. Each one you approve is tested: it applies to most companies and is held back from a random share, and the result says whether replies moved the way it predicted, or that there is no clear answer yet. You decide what to keep. A change that makes results worse, or raises bounces, unsubscribes or spam complaints, is switched off automatically, and the next analysis is told what worked and what did not, so it does not propose the same mistake twice. The writing habits it learns from your edits are tested the same way, you can test a rule you wrote yourself, and a weekly check tells you if scores stop predicting replies." + notYet },

    { topic: "Scores and priorities", q: "How soon will I see it learn?", a: "Not straight away. By default a learned change is followed for 30 days, and a verdict needs at least 20 companies in each group. On a small list many tests end with no clear answer, and Huntloop says so rather than guessing." },
    /* ── Outreach and email ── */
    { topic: "Outreach and email", top: true, q: "Can it email people without me?", a: "Only if an owner or admin raises a campaign's level. New campaigns start at 0, where every message waits for a person." },
    { topic: "Outreach and email", q: "How are emails written?", a: "Each one is drafted from the opportunity's evidence, for one person, and cites what it relies on. Formulaic phrases, unsupported claims and restricted competitor names cause a draft to be rejected." + notYet },
    { topic: "Outreach and email", q: "Whose mailbox sends the email?", a: "Your own Gmail or Outlook mailbox, once you connect it. Huntloop does not send cold email from shared servers." },
    { topic: "Outreach and email", q: "How does it protect my sending domain?", a: "Daily limits, spacing between messages, a cap per contact and per company, a gradual start for new mailboxes, SPF, DKIM, DMARC and MX checks, business hours in the recipient's country, and a pause when too many messages bounce." },
    { topic: "Outreach and email", q: "Can people unsubscribe?", a: "Yes. Every campaign email carries a one-click unsubscribe link and your postal address, and a written \"remove me\" is honoured by rule, even when AI is unavailable." },
    { topic: "Outreach and email", q: "Can I see how each step of a campaign performs?", a: "Yes. Each email step shows how many were sent, replied, replied warmly, booked a meeting or opted out. A reply rate appears from ten sends; below that it says there are too few to tell." },

    { topic: "Outreach and email", q: "What reply rate should I expect?", a: (live ? "We do not publish one. It depends on your market, your offer and your list, and an average from other people's campaigns would not tell you much about yours." : "We do not publish one. Sending is not switched on, so there are no customer results to report, and every number on this site is an example.") + " Inside the app, each campaign step shows its own reply rate once it has ten sends." },
    /* ── Replies and daily work ── */
    { topic: "Replies and daily work", q: "What happens when someone replies?", a: "The sequence stops, the deal moves to Replied, the conversation appears in Needs you, and any request or objection is added to demand themes. Automatic replies and bounces are not counted as engagement." },
    { topic: "Replies and daily work", q: "What is Needs you?", a: "A ranked list of what needs a person today: replies, drafts to approve, due steps, quiet deals and untouched Hot opportunities. Each item says why it is there. You can work it from the keyboard." },
    { topic: "Replies and daily work", top: true, q: "Does it replace my CRM?", a: "No. It keeps its own pipeline and can push to HubSpot. Email goes from your own Gmail or Outlook." },
    { topic: "Replies and daily work", q: "Can I log calls and meetings?", a: "Yes. Calls, meetings and LinkedIn touches are logged in the activity timeline, with next steps and due dates." },

    /* ── Teams ── */
    { topic: "Teams", q: "What roles are there?", a: "Owner, admin, member and viewer. Roles are enforced by the database, not only hidden in the interface, so a viewer cannot change anything even by calling the server directly." },
    { topic: "Teams", q: "How do colleagues join?", a: "Invite them by email, or let colleagues on your company's email domain ask to join for an owner or admin to approve." },
    { topic: "Teams", q: "Can I see who did what?", a: "Yes. Administrative actions are recorded in an activity log that owners and admins can download as a CSV file." },

    /* ── Connections ── */
    { topic: "Connections", q: "Which tools does it connect to?", a: "HubSpot for your CRM, Gmail and Microsoft 365 for email, Apollo, Hunter and ZeroBounce for business data, and Anthropic Claude for AI. Credentials are encrypted before they are stored." },
    { topic: "Connections", q: "Is there an API, Slack or Salesforce?", a: "Not today. There is no public API, Slack connection or Salesforce connector." },

    /* ── Privacy and security ── */
    { topic: "Privacy and security", top: true, q: "Is my data private?", a: "Workspace data is isolated in the database. You can export or erase it." },
    { topic: "Privacy and security", q: "Can I remove a person's data?", a: "Yes. Export everything held about a person, or erase them while keeping the do-not-contact record so they are never emailed again." },
    { topic: "Privacy and security", q: "Is there two-step sign-in or SSO?", a: "Two-step sign-in with an authenticator app is available to everyone. SSO and SCIM are not available." },

    /* ── Plans and availability ── */
    { topic: "Plans and availability", top: true, q: "What works today?", a: live ? "The whole loop runs in production: research, scoring, drafting, sending and replies." : "The website, sign-in pages and database are live. Research, sending and Exchange are built and tested, and not switched on." },
    { topic: "Plans and availability", q: "What does it cost?", a: "You can create a workspace for free. There is no checkout yet, so nothing can charge you; plan limits are shown inside the app under Settings → General." },

    /* ── Exchange ── */
    { topic: "Exchange", q: "What is Huntloop Exchange?", a: "The reverse of cold outreach: a buyer states a need, suppliers with matching offerings see an anonymous card, and an introduction happens only when both sides choose it. It is a preview and switched off." },
    { topic: "Exchange", q: "Who can see an Exchange request?", a: "The buyer chooses, per request: private, counted only, an anonymous card, or open to introductions. Their identity stays hidden until they accept, and Exchange data never feeds cold outreach." },
  ];
}
