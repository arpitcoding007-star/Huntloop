import { matchRoute, routeById, type RouteDef } from "../navigation/registry";
import type { ActivityId } from "./sprites";

/**
 * What the companion does and says on each page.
 *
 * Keyed by route id from the navigation registry. A page without its own
 * entry borrows its nearest parent's (a company page uses Companies'), then
 * falls back to its section's, so a new route gets something sensible without
 * an edit here. Answers name only pages and controls that exist; when a
 * question needs the workspace's own data, the helper offers the assistant.
 */

export interface Faq {
  q: string;
  a: string;
}

export interface CompanionPage {
  activity: ActivityId;
  /** One line on what this page is for. */
  about: string;
  faqs: Faq[];
}

const ASK: Faq = {
  q: "Can I ask about my own data?",
  a: "Yes. Ask the assistant: it answers from your workspace's records and shows which ones it used.",
};

const PAGES: Record<string, CompanionPage> = {
  dashboard: {
    activity: "wave",
    about: "Your starting point: what changed, what needs you, and where to go next.",
    faqs: [
      { q: "What should I do first?", a: "Start with Needs you in Outreach: it lists the drafts, replies and decisions waiting on you, most urgent first." },
      { q: "Where do I set up what I sell?", a: "Learn → Business knowledge. Connect your website, answer a few questions or paste a draft from your own AI assistant. Huntloop uses it to judge fit and write outreach." },
    ],
  },
  opportunities: {
    activity: "fish",
    about: "Companies Huntloop found that look like a fit, with the evidence for each.",
    faqs: [
      { q: "Where do these come from?", a: "From your searches and sources (Discover → Searches & sources), imports, and companies you research yourself." },
      { q: "Why is one scored higher than another?", a: "Open it: each score lists the signals and rules behind it. You can change the rules in Settings → Scoring." },
      ASK,
    ],
  },
  matches: {
    activity: "fish",
    about: "The few companies to talk to next for this project, with why, and what each side gets.",
    faqs: [
      { q: "How is this different from Opportunities?", a: "Opportunities is the whole list. Matches is the short one: nobody has contacted these yet, and they are ordered by fit, timing, your brief and how similar meetings went." },
      { q: "How do I get better matches?", a: "Complete the brief under Learn → Business knowledge, mark the ones that are not a match, and say how your meetings went when asked." },
      ASK,
    ],
  },
  companies: {
    activity: "research",
    about: "Every company in your workspace, whether or not it is an opportunity yet.",
    faqs: [
      { q: "How do I add a company?", a: "Use Research a company for one website, or Import a list for many at once." },
      ASK,
    ],
  },
  analyze: {
    activity: "research",
    about: "Paste a company's website and Huntloop researches it for fit, needs and timing.",
    faqs: [
      { q: "Does research use my plan's AI allowance?", a: "Yes. Usage & activity in Settings shows what has been used this period." },
      { q: "Can I research a company I already have?", a: "Yes. Running it again refreshes what Huntloop knows about it." },
    ],
  },
  imports: {
    activity: "carry",
    about: "Bring in companies or people from a CSV file.",
    faqs: [
      { q: "What columns do I need?", a: "A domain column. It is what keeps one company one row, so the next import does not create duplicates." },
      { q: "What happens to duplicates?", a: "The same company twice in one file becomes one row, and a domain you already have attaches to that company rather than adding another." },
    ],
  },
  sources: {
    activity: "scout",
    about: "The searches and sources Huntloop watches for new opportunities.",
    faqs: [
      { q: "How often are sources checked?", a: "Each source runs on its own schedule; the list shows when it last ran and whether it is healthy." },
      ASK,
    ],
  },
  contacts: {
    activity: "sort",
    about: "The people to reach at each account.",
    faqs: [
      { q: "How do I save a list?", a: "On Opportunities or Companies, filter the table and choose Save view. It appears under Saved lists." },
      { q: "Will Huntloop email someone who unsubscribed?", a: "No. Unsubscribes and suppressions are checked before every send." },
    ],
  },
  "contacts.lists": {
    activity: "sort",
    about: "Lists of people you saved, to review or reach together.",
    faqs: [{ q: "How do I make a list?", a: "On Opportunities or Companies, filter the table and choose Save view." }],
  },
  "needs-you": {
    activity: "flag",
    about: "Everything waiting on a decision from you, most urgent first.",
    faqs: [
      { q: "Why is something here?", a: "Each item says why: a draft to approve, a reply to answer, or a decision only you can make." },
      { q: "Can I put something off?", a: "Yes. Snooze it and it comes back when you chose." },
    ],
  },
  outreach: {
    activity: "send",
    about: "Draft, approve and send outreach, one message or a whole campaign.",
    faqs: [
      { q: "Does anything send without me?", a: "Drafts wait for approval unless your sending rules say otherwise. See Settings → Sending rules." },
      { q: "How are drafts written?", a: "From what you sell, who buys it, the research on each company and the instructions you gave the assistant." },
    ],
  },
  inbox: {
    activity: "mail",
    about: "Replies to your outreach, sorted by what they mean.",
    faqs: [
      { q: "Where do replies come from?", a: "From the mailboxes you connected in Settings → Mailboxes & domains." },
      ASK,
    ],
  },
  "outreach.log": {
    activity: "send",
    about: "A record of every message sent and what happened to it.",
    faqs: [{ q: "Can I export this?", a: "Settings → Data & privacy covers exports of your workspace's data." }],
  },
  pipeline: {
    activity: "cart",
    about: "Your deals by stage, from first contact to won or lost.",
    faqs: [
      { q: "How do I move a deal?", a: "Drag its card to another stage, or change the stage on the deal itself." },
      ASK,
    ],
  },
  performance: {
    activity: "chart",
    about: "How your outreach is doing: sends, replies, meetings and what is working.",
    faqs: [
      { q: "What period do these figures cover?", a: "The page says at the top, and you can change it there." },
      { q: "Can I get a report to share?", a: "Yes. Open the performance report from this page." },
    ],
  },
  intelligence: {
    activity: "idea",
    about: "Patterns Huntloop noticed across your accounts and outreach.",
    faqs: [ASK],
  },
  competitors: {
    activity: "research",
    about: "The competitors you track, and where they show up in your deals.",
    faqs: [{ q: "How do I add one?", a: "Add it here by name and website; Huntloop starts watching for it in your accounts." }],
  },
  learn: {
    activity: "idea",
    about: "What Huntloop has learned from your results, and what it changed because of it.",
    faqs: [{ q: "What does it learn from?", a: "Your own results: what you send, the replies you get and how deals end." }, ASK],
  },
  demand: {
    activity: "chart",
    about: "What your prospects are asking for, grouped into themes.",
    faqs: [ASK],
  },
  memory: {
    activity: "sort",
    about: "What the AI remembers about your business, accounts and deals.",
    faqs: [
      { q: "Can I delete a memory?", a: "Yes. Deleting one stops the AI using it from then on." },
      { q: "Where are my personal preferences?", a: "Settings → You lists what Huntloop remembers about you alone." },
    ],
  },
  assistant: {
    activity: "idea",
    about: "Your conversations with the assistant.",
    faqs: [ASK],
  },
  "settings.overview": {
    activity: "tune",
    about: "How this workspace is set up, at a glance.",
    faqs: [{ q: "Who can change settings?", a: "Admins change workspace settings. Settings → You is yours alone." }],
  },
  "settings.you": {
    activity: "tune",
    about: "Your profile, appearance, sign-in and notifications. This is also where you set up the companion.",
    faqs: [{ q: "How do I turn the companion off?", a: "In the Companion card on this page. You can also switch character or keep it still." }],
  },
  analytics: {
    activity: "chart",
    about: "What the AI has cost this workspace, by feature.",
    faqs: [{ q: "How do I keep costs down?", a: "Usage & activity shows the limits in force; admins can change them." }],
  },
};

const BY_SECTION: Record<string, CompanionPage> = {
  home: PAGES.dashboard!,
  discover: PAGES.opportunities!,
  contacts: PAGES.contacts!,
  outreach: PAGES.outreach!,
  pipeline: PAGES.pipeline!,
  learn: PAGES.learn!,
  exchange: {
    activity: "wave",
    about: "Say what you need, and see who can supply it.",
    faqs: [{ q: "Who sees my requests?", a: "Exchange → Privacy shows exactly what is shared and with whom." }],
  },
  settings: PAGES["settings.overview"]!,
};

const FALLBACK: CompanionPage = {
  activity: "wave",
  about: "Ask the assistant anything about Huntloop or your workspace.",
  faqs: [ASK],
};

export interface PageGuide extends CompanionPage {
  /** The page's own name, from the registry. */
  label: string;
}

/** The guide for a pathname like `/acme/opportunities/123`. */
export function guideFor(pathname: string): PageGuide {
  const route = matchRoute(pathname);
  if (!route) return { ...FALLBACK, label: "Huntloop" };
  let r: RouteDef | undefined = route;
  const seen = new Set<string>();
  while (r && !PAGES[r.id] && !seen.has(r.id)) {
    seen.add(r.id);
    r = r.parent ? routeById(r.parent) : undefined;
  }
  const page = (r && PAGES[r.id]) ?? BY_SECTION[route.section] ?? FALLBACK;
  return { ...page, label: route.label };
}

/** Every route id with its own entry — for the registry test. */
export const GUIDED_ROUTES = Object.keys(PAGES);
