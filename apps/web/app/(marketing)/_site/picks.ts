import type { EventType } from "@huntloop/ai";

/**
 * The example picks: every company and person the public site shows as chosen
 * comes from here, so the hero, the loop, the reasons, the proof, the draft
 * and the use-case pages tell one story instead of six copies of one.
 *
 * ── The rules (lib/site-picks.test.ts holds the site to them) ─────────────────────
 *
 *   · Each pick has its own kind of event. Until 10 Dec 2026 nearly every
 *     reason on the site was a job post, which made the product look as if it
 *     could only read job boards. `event` is the extractor's own vocabulary
 *     (EVENT_TYPES), so the site cannot show a kind the product does not know.
 *   · Four answers, never one: why this company, why now, why this person,
 *     and what the evidence is. Those lines state what the facts support.
 *   · The conclusion is kept apart from the facts, carries a confidence, and
 *     names the facts it rests on. What was not found is said too.
 *   · The next step follows from this company's evidence. It is not always an
 *     email: one pick says to ask through a tender, and one says to wait.
 *
 * Every company and person is invented, so a source is named by its kind
 * ("Press release") and never linked: a link would have to be a fake one.
 */
export type Tone = "hot" | "warm" | "watch";

export interface PickFact {
  what: string;
  /** Where it was read, and when. */
  source: string;
}

export interface Pick {
  slug: string;
  name: string;
  /** What the company is, and its size. */
  line: string;
  tone: Tone;
  score: number;
  event: EventType;
  /** The event's kind in a visitor's words. */
  word: string;
  /** What happened, short enough for one line of a card. */
  headline: string;
  source: string;
  when: string;
  company: string;
  now: string;
  person: { name: string; title: string; why: string };
  facts: readonly [PickFact, PickFact, PickFact];
  /** A conclusion, and which facts (counted from 1) it rests on. */
  guess: { text: string; confidence: "high" | "medium" | "low"; from: readonly number[] };
  unknown: string;
  next: string;
}

/** What the example workspace behind the home page's picks sells. */
export const SELLER = "month-end close software to companies of 50 to 500 people";

/** The home page's six, in the order the funnel's six dots are drawn. */
export const PICKS = [
  {
    slug: "halden",
    name: "Halden Health",
    line: "Clinic group · 210 people",
    tone: "hot",
    score: 92,
    event: "acquisition",
    word: "Acquisition",
    headline: "Bought three clinics",
    source: "Press release",
    when: "3 days ago",
    company: "A clinic group inside your size range, with four sets of accounts to close instead of one.",
    now: "The three clinics join next month, and the first combined month-end comes right after.",
    person: {
      name: "Maya Chen",
      title: "Group Finance Director",
      why: "Owns the close, and leads the finance side of the move.",
    },
    facts: [
      { what: "Three clinics bought, joining next month", source: "Press release · 3 days ago" },
      { what: "Each clinic files its own accounts", source: "Company register · latest filings" },
      { what: "Maya Chen leads the finance side of the move", source: "Press release · paragraph 4" },
    ],
    guess: { text: "The first combined month-end will be put together by hand.", confidence: "medium", from: [1, 2] },
    unknown: "Whether a system for the group has been chosen",
    next: "Write to Maya before the clinics join. Ask how the first combined close will work.",
  },
  {
    slug: "orbitline",
    name: "Orbitline",
    line: "Fleet software · 140 people",
    tone: "hot",
    score: 90,
    event: "funding",
    word: "Funding",
    headline: "Raised a Series B",
    source: "Press release",
    when: "yesterday",
    company: "Sells in four currencies, the kind of close your product shortens most.",
    now: "The round closed this week. It adds two investors to the board and pays for a US launch.",
    person: {
      name: "Daniel Osei",
      title: "Chief Financial Officer",
      why: "Signs the accounts, so the board’s numbers come from Daniel.",
    },
    facts: [
      { what: "Series B closed: two new board members, a US launch", source: "Press release · yesterday" },
      { what: "Prices are listed in four currencies", source: "Pricing page · read today" },
      { what: "Daniel Osei signed the last accounts", source: "Company register · latest filing" },
    ],
    guess: { text: "The new board will ask for one monthly view across every currency.", confidence: "medium", from: [1, 2] },
    unknown: "How long their close takes today",
    next: "Skip the congratulations. Open with the board pack that two countries will need.",
  },
  {
    slug: "norland",
    name: "Norland Housing",
    line: "Housing association · 320 people",
    tone: "hot",
    score: 88,
    event: "other",
    word: "Open tender",
    headline: "Finance system out to tender",
    source: "Tender notice",
    when: "2 days ago",
    company: "The tender asks for a multi-entity close and an audit trail. You do both.",
    now: "They are buying, and there is a date: bids are due in three weeks.",
    person: {
      name: "Grace Adeyemi",
      title: "Head of Finance",
      why: "Holds the budget, according to the notice. Procurement only runs the process.",
    },
    facts: [
      { what: "Multi-entity close and audit trail wanted, bids due in three weeks", source: "Public tender notice · 2 days ago" },
      { what: "Twelve requirements use one supplier’s own terms", source: "Tender document · section 3" },
      { what: "Grace Adeyemi holds the budget", source: "Public tender notice · contacts" },
    ],
    guess: { text: "Another supplier may have helped shape the requirements.", confidence: "low", from: [2] },
    unknown: "Whether the current supplier is bidding",
    next: "No cold email. Ask a question through the tender first, then decide whether to bid.",
  },
  {
    slug: "tallis",
    name: "Tallis Group",
    line: "Property services · 380 people",
    tone: "warm",
    score: 84,
    event: "leadership_change",
    word: "New leader",
    headline: "Named a new CFO",
    source: "Company blog",
    when: "4 days ago",
    company: "Nine companies under one parent, and the right size for you.",
    now: "The new CFO started this month. The last one held the job for eleven years.",
    person: {
      name: "Priya Nair",
      title: "Chief Financial Officer",
      why: "Decides how finance runs, and has spoken in public about changing finance systems.",
    },
    facts: [
      { what: "A new CFO, the first change in eleven years", source: "Company blog · 4 days ago" },
      { what: "Nine companies report to one parent", source: "Company register · latest filings" },
      { what: "Priya Nair gave a talk on changing finance systems", source: "Conference programme · last spring" },
    ],
    guess: { text: "How finance runs will be reviewed in the first quarter.", confidence: "medium", from: [1, 3] },
    unknown: "Whether next year’s budget is already set",
    next: "Open with the talk, not the job title. Ask what should stay and what should change.",
  },
  {
    slug: "brightwell",
    name: "Brightwell Labs",
    line: "Lab instruments · 95 people",
    tone: "warm",
    score: 81,
    event: "product_launch",
    word: "Product launch",
    headline: "Launched a subscription",
    source: "Launch post",
    when: "5 days ago",
    company: "Sold instruments once, and now bills monthly too. Your product closes both together.",
    now: "The plan opened five days ago, so this month-end is the first with both.",
    person: {
      name: "Tomas Reyes",
      title: "Financial Controller",
      why: "Runs revenue accounting, so the new billing lands on this desk before the CFO’s.",
    },
    facts: [
      { what: "A monthly subscription plan opened to customers", source: "Launch post · 5 days ago" },
      { what: "Until now, every instrument was a one-off sale", source: "Annual report · page 9" },
      { what: "Tomas Reyes runs revenue accounting", source: "Team page · read today" },
    ],
    guess: { text: "Revenue now has to be spread over each contract, a new job at month-end.", confidence: "medium", from: [1, 2] },
    unknown: "How many customers have taken the plan",
    next: "Ask one question: how are the first subscriptions being booked?",
  },
  {
    slug: "kestrel",
    name: "Kestrel Freight",
    line: "Road freight · 460 people",
    tone: "watch",
    score: 71,
    event: "technology_adoption",
    word: "System change",
    headline: "Retiring its old ERP",
    source: "Supplier notice",
    when: "last week",
    company: "Three depots with separate books, near the top of your size range.",
    now: "Suppliers were told the old system closes in the spring, so the change is under way.",
    person: {
      name: "Ines Duarte",
      title: "Head of Finance Systems",
      why: "Signed the notice, and is the contact it gives for the change.",
    },
    facts: [
      { what: "The old ERP closes in the spring", source: "Supplier notice · last week" },
      { what: "Three depots report separately", source: "Annual report · page 14" },
      { what: "Ines Duarte runs the change", source: "Supplier notice · signature" },
    ],
    guess: { text: "Closing tools will be chosen after the ERP, not before it.", confidence: "low", from: [1] },
    unknown: "Which ERP is replacing it",
    next: "Wait. Huntloop watches for the new ERP’s name, and that is the day to write.",
  },
] as const satisfies readonly Pick[];

export type PickSlug = (typeof PICKS)[number]["slug"];

export const pickOf = (slug: PickSlug): Pick => PICKS.find((p) => p.slug === slug)!;

/**
 * The hero's stories (CatchHero.tsx): four picks written to, each with the
 * draft, what came back and what it taught. The tender and the pick to wait
 * on are not here, because neither gets an email.
 */
export interface Story {
  pick: Pick;
  /** How many of the pick's facts the draft uses. */
  uses: number;
  draft: string;
  reply: string;
  lesson: string;
  points: number;
}

export const STORIES: readonly Story[] = [
  {
    pick: pickOf("halden"),
    uses: 2,
    draft:
      "Hi Maya, I read that the three clinics join next month. Each files its own accounts today, so the first combined month-end could be a long one. We close groups like yours as one. Worth a short call?",
    reply: "Good timing. We’re planning that first close now. Does Thursday work?",
    lesson: "Logged: a reply after an acquisition",
    points: 1,
  },
  {
    pick: pickOf("orbitline"),
    uses: 2,
    draft:
      "Hi Daniel, a US launch and two new board members will want one set of numbers, and you already price in four currencies. We close them together each month. Shall I show you a sample board pack?",
    reply: "The board asked for exactly that. Can you show me on Friday?",
    lesson: "Logged: a reply after a funding round",
    points: 1,
  },
  {
    pick: pickOf("tallis"),
    uses: 2,
    draft:
      "Hi Priya, I came across your talk on changing finance systems. With nine companies to close each month at Tallis, what would you keep, and what would you change first? Happy to compare notes.",
    reply: "You found the talk! Send me two times for next week.",
    lesson: "Logged: a reply to an opener citing a talk",
    points: 1,
  },
  {
    pick: pickOf("brightwell"),
    uses: 2,
    draft:
      "Hi Tomas, Brightwell now sells by the month as well as by the instrument. How are you booking the first subscriptions? We close both together, and I can show you how in fifteen minutes.",
    reply: "In a spreadsheet, honestly. Show me how you would do it.",
    lesson: "Logged: a reply after a billing change",
    points: 1,
  },
];

/**
 * One pick per use-case page, for what that reader sells. These are kinds of
 * reason the home page's six leave out: a partnership, a move upmarket, a new
 * rule, and trouble in the open.
 */
export interface UseCasePick {
  /** Who is selling, so the pick's relevance can be judged. */
  seller: string;
  pick: Pick;
}

export const USE_CASE_PICKS: Readonly<Record<string, UseCasePick>> = {
  "founder-led-sales": {
    seller: "You sell customer onboarding software to small software companies.",
    pick: {
      slug: "quill",
      name: "Quill Analytics",
      line: "Reporting software · 12 people",
      tone: "warm",
      score: 82,
      event: "partnership",
      word: "Partnership",
      headline: "Joined a payroll provider’s app store",
      source: "Partner page",
      when: "4 days ago",
      company: "Twelve people, and new customers set themselves up from a nine-page PDF.",
      now: "The listing went live this week, in front of the payroll provider’s own customers.",
      person: {
        name: "Leo Marsh",
        title: "Co-founder",
        why: "Answers the setup questions in the public forum, so every new customer costs Leo time.",
      },
      facts: [
        { what: "Listed in a payroll provider’s app store", source: "Partner page · 4 days ago" },
        { what: "The setup guide is a nine-page PDF", source: "Help centre · read today" },
        { what: "Leo Marsh answers the setup questions", source: "Public forum · last 30 days" },
      ],
      guess: { text: "New customers will arrive faster than a PDF and one founder can help them.", confidence: "medium", from: [1, 2, 3] },
      unknown: "How many customers the listing brings",
      next: "Write founder to founder. One line about the guide, one question about a customer’s first week.",
    },
  },
  "outbound-teams": {
    seller: "Your team sells security-review software to business software companies.",
    pick: {
      slug: "marlow",
      name: "Marlow Desk",
      line: "Help-desk software · 160 people",
      tone: "hot",
      score: 87,
      event: "product_launch",
      word: "Move upmarket",
      headline: "Added an Enterprise plan",
      source: "Pricing page",
      when: "changed 6 days ago",
      company: "Sold to small teams until now. Larger buyers send security questionnaires, which is what you handle.",
      now: "The plan appeared six days ago, and a customer is already asking for a security report.",
      person: {
        name: "Hana Sato",
        title: "VP Engineering",
        why: "Told that customer, in public, that the report is being worked on.",
      },
      facts: [
        { what: "An Enterprise plan added above two small-team plans", source: "Pricing page · changed 6 days ago" },
        { what: "A customer asked for a security report", source: "Community forum · 2 weeks ago" },
        { what: "Hana Sato said it is being worked on", source: "Community forum · 9 days ago" },
      ],
      guess: { text: "Security questions will slow down the first large deals.", confidence: "medium", from: [1, 2] },
      unknown: "Whether an audit has started",
      next: "Mention the forum thread. Offer the checklist, and ask who owns the audit.",
    },
  },
  agencies: {
    seller: "Your client sells packaging-reporting software to food brands.",
    pick: {
      slug: "fenwick",
      name: "Fenwick Foods",
      line: "Chilled meals · 240 people",
      tone: "warm",
      score: 85,
      event: "regulatory",
      word: "New rule",
      headline: "Must report its packaging by weight",
      source: "Regulator’s guidance",
      when: "this month",
      company: "Sixty products in plastic trays, and every tray has to be counted.",
      now: "The rule applies from next quarter, and last year’s packaging totals are marked “estimated”.",
      person: {
        name: "Omar Haddad",
        title: "Head of Sustainability",
        why: "Signed the packaging pages of the last report, so the new numbers land here too.",
      },
      facts: [
        { what: "Food brands this size must report from next quarter", source: "Regulator’s guidance · this month" },
        { what: "Sixty products are sold in plastic trays", source: "Product pages · read today" },
        { what: "Totals marked “estimated”, signed by Omar Haddad", source: "Sustainability report · page 14" },
      ],
      guess: { text: "Estimates will not be enough for the first filing.", confidence: "medium", from: [1, 3] },
      unknown: "Whether a consultant already does this for them",
      next: "In your client’s voice, ask how the totals will go from estimated to measured.",
    },
  },
  "account-based": {
    seller: "You sell monitoring software, and this account has been on your list for a year.",
    pick: {
      slug: "arden",
      name: "Arden Pay",
      line: "Payments · 450 people",
      tone: "hot",
      score: 91,
      event: "outage_or_incident",
      word: "Public incidents",
      headline: "Three incidents in six weeks",
      source: "Status page",
      when: "2 days ago",
      company: "One of your named accounts. It has fitted all year; what was missing was a reason to write.",
      now: "The last incident took four hours, and their own write-up promises “better alerting”.",
      person: {
        name: "Ruth Lindqvist",
        title: "VP Engineering",
        why: "Wrote the write-up, and is named in it as leading the alerting work.",
      },
      facts: [
        { what: "Three incidents, the last one four hours long", source: "Public status page · 2 days ago" },
        { what: "The write-up promises “better alerting”", source: "Engineering blog · yesterday" },
        { what: "Ruth Lindqvist leads the alerting work", source: "Engineering blog · yesterday" },
      ],
      guess: { text: "Better monitoring now has an owner, and a reason to be paid for.", confidence: "medium", from: [1, 2, 3] },
      unknown: "Whether they will extend the tool they already have",
      next: "Leave the outage out of the first line. Offer help with one item from their own plan.",
    },
  },
};
