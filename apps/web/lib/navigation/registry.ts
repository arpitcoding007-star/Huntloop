/**
 * Every in-app route, once.
 *
 * The sidebar, the jump-to palette's pages and (next) the location trail and
 * document titles all read this list. Before it, each kept its own: the nav
 * array in `OrgShell`, the palette derived from that, 45 hand-written
 * `metadata` titles and 45 hand-written `h1`s. Two pages had already drifted
 * ("What we've learned" is titled "Learn"; "Prospect demand" is titled "What
 * prospects ask for"). See `design/navigation/PLAN.md` §14.
 *
 * ── Plain data, on purpose ──────────────────────────────────────────────
 *
 * No component references and no imports. Icons are names, resolved to
 * Lucide components in `icons.ts`, because icon components cannot cross the
 * server→client boundary as props (the reason the nav used to be built inside
 * the client shell). Plain data can be read by a Server Component, by the
 * client shell, and by `scripts/audit.mjs`, which imports this file directly
 * (Node strips the types): NAV-01 checks every nav route exists, NAV-04 that
 * every page has an entry here.
 */

/**
 * The places in the sidebar (design/calm/PLAN.md). One row each; a row with
 * more than one page shows them as tabs at the top of the page.
 */
export type SectionId =
  | "home"
  | "needs"
  | "pipeline"
  | "opportunities"
  | "companies"
  | "exchange"
  | "performance"
  | "learn"
  | "settings";

/** Lucide icon names. `icons.ts` maps each to its component. */
export type IconKey =
  | "activity"
  | "arrow-left-right"
  | "bar-chart-2"
  | "bar-chart-3"
  | "bell"
  | "brain"
  | "building"
  | "building-2"
  | "clipboard-list"
  | "coins"
  | "crosshair"
  | "flame"
  | "gauge"
  | "globe"
  | "graduation-cap"
  | "handshake"
  | "history"
  | "house"
  | "inbox"
  | "kanban-square"
  | "layers"
  | "lightbulb"
  | "list-todo"
  | "lock"
  | "message-square-plus"
  | "messages-square"
  | "package"
  | "plug"
  | "radar"
  | "scroll-text"
  | "send"
  | "settings"
  | "shield-check"
  | "sparkles"
  | "store"
  | "swords"
  | "target"
  | "upload"
  | "user-check"
  | "user-round"
  | "users"
  | "zap"
  | "compass"
  | "list"
  | "flask-conical"
  | "trending-up"
  | "eye"
  | "sliders-horizontal"
  | "settings-2"
  | "layout-grid"
  | "mail-check";

/** A deployment flag that hides a route, and any section made of it, entirely. */
export type FlagKey = "exchange";

/**
 * Something a workspace may not hold yet. `lib/data/menu.ts` asks for each;
 * `network` is never held: Find professionals searches the people who chose to
 * be found, and there are too few to give it a place of its own.
 */
export type HoldKey =
  | "people"
  | "lists"
  | "network"
  | "opportunities"
  | "messages"
  | "touches"
  | "outcomes"
  | "competitors"
  | "experiments"
  | "demand"
  | "memories"
  | "conversations";

export interface RouteDef {
  /** Stable id: `opportunities`, `opportunities.detail`. */
  id: string;
  /**
   * The route under `/[org]`, spelled as its folder path, so it can be
   * compared with the file tree: `/opportunities/[id]`.
   */
  path: string;
  /** The nav row's text. Later the crumb and the default `<title>`. */
  label: string;
  /** Where the page belongs, including pages that have no nav row. */
  section: SectionId;
  /** The page one level up, for detail and child pages. */
  parent?: string;
  /** Required for a route that appears in a section's `items`. */
  icon?: IconKey;
  /** A trailing tag on the nav row. */
  badge?: "ai";
  /** A live number on the nav row, from the shell's chrome. */
  count?: "needsYou" | "opportunities";
  /** Absent, not greyed out, while the flag is off. */
  flag?: FlagKey;
  /**
   * The row waits under More until the workspace holds one of these, then
   * moves to its own place (plan §4: "Pages appear when they're useful"). An
   * empty Experiments page is a question a new workspace cannot answer.
   */
  appearsWith?: HoldKey;
  /**
   * The page does not exist yet. The nav renders the row as a label, not a
   * link, and `audit.mjs` NAV-01 fails the build for a nav route without a
   * page that does not carry this. Seventeen of seventeen have had it
   * removed, so nothing carries it today. Keep the flag and the rule: the
   * next destination added ahead of its page needs both, and they make
   * "add the label, not the link" the cheaper option rather than a
   * discipline to remember.
   */
  unbuilt?: true;
}

export interface SectionDef {
  id: SectionId;
  /** The row's text, one or two words. */
  label: string;
  icon: IconKey;
  /** The list, or pinned to its foot. */
  placement: "rail" | "foot";
  flag?: FlagKey;
  /** The heading the row sits under. The first few rows, the daily work, have none. */
  heading?: "Discover" | "Results";
  /** Route ids, in tab order. The first is where the row leads. */
  items: readonly string[];
  /**
   * Pages of this place that are actions rather than places: they open from
   * Create or from the assistant, so they are not tabs. Search still finds
   * them, and their row lights while one is open.
   */
  quiet?: readonly string[];
  /** A heading that starts at the given item id, in Settings' own list: `{ ops: "Admin" }`. */
  groups?: Readonly<Record<string, string>>;
}

/*
 * ── Routes ──────────────────────────────────────────────────────────────
 *
 * The vocabulary follows the master context's loop (SIGNAL → CONTEXT →
 * INTENT → OPPORTUNITY, §4) rather than a campaign tool's Leads / Campaigns /
 * Inbox. "Opportunities", not "Leads": §1 is explicit that the unit of the
 * product is a qualified opportunity with evidence, and the nav is where that
 * vocabulary either sticks or quietly reverts.
 */
export const ROUTES: readonly RouteDef[] = [
  /* Home is the one destination that is not a stage of the loop: it is the
     view *of* the loop. As a one-item section it has no panel, so it gets the
     full width. It grows from starting actions into the Command Center as
     real data arrives (redesign, SPEC §5). */
  { id: "dashboard", path: "/dashboard", label: "Today", section: "home", icon: "house" },
  /* The bell's full page (PLAN.md §5.6). No nav row: the bell is its door. */
  { id: "updates", path: "/updates", label: "Updates", section: "home" },
  /* The changelog, from the More menu (D-7). No nav row. */
  { id: "whats-new", path: "/whats-new", label: "What’s new", section: "home" },

  // ── Discover (was Hunt, plus Sources from Company)
  /* The few to start with, for the project being worked in: a ranked view of
     Opportunities, the brief and past meetings, not a second list. */
  { id: "matches", path: "/matches", label: "Matches", section: "opportunities", icon: "handshake", appearsWith: "opportunities" },
  { id: "opportunities", path: "/opportunities", label: "Opportunities", section: "opportunities", icon: "flame", count: "opportunities" },
  { id: "opportunities.detail", path: "/opportunities/[id]", label: "Opportunity", section: "opportunities", parent: "opportunities" },
  { id: "companies", path: "/companies", label: "Companies", section: "companies", icon: "building-2" },
  { id: "companies.detail", path: "/companies/[id]", label: "Company", section: "companies", parent: "companies" },
  /* "Analyze a URL" was an internal name for a user's question. */
  { id: "analyze", path: "/analyze", label: "Research a company", section: "companies", icon: "globe" },
  { id: "imports", path: "/imports", label: "Import a list", section: "companies", icon: "upload" },
  /* Where Discover looks. Promoted to a destination in §10; moved here from
     Company because it is part of finding, not of describing yourself. */
  { id: "sources", path: "/sources", label: "Searches & sources", section: "settings", icon: "radar" },

  // ── Contacts (new): the people to reach, across every company
  { id: "contacts", path: "/contacts", label: "People", section: "companies", icon: "user-round", appearsWith: "people" },
  { id: "contacts.lists", path: "/contacts/lists", label: "Saved lists", section: "companies", icon: "list", appearsWith: "lists" },
  { id: "contacts.network", path: "/contacts/network", label: "Find professionals", section: "companies", icon: "users", appearsWith: "network" },
  { id: "contacts.lists.detail", path: "/contacts/lists/[id]", label: "List", section: "companies", parent: "contacts.lists" },
  { id: "contacts.duplicates", path: "/contacts/duplicates", label: "Duplicate people", section: "companies", parent: "contacts" },
  { id: "contacts.detail", path: "/contacts/[id]", label: "Person", section: "companies", parent: "contacts" },

  // ── Outreach (was Engage, without Pipeline)
  /* First because it is the work itself: the ranked queue of replies, drafts,
     due steps and quiet accounts (0037). The same number Home shows. */
  { id: "needs-you", path: "/needs-you", label: "Needs you", section: "needs", icon: "list-todo", count: "needsYou" },
  { id: "outreach", path: "/outreach", label: "Drafts & campaigns", section: "needs", icon: "send" },
  /* No count until something counts it. "12" was a fixture. */
  { id: "inbox", path: "/inbox", label: "Inbox", section: "needs", icon: "inbox", appearsWith: "messages" },
  /* Every reach-out on every channel, with what came of it: a view over the
     activity ledger, not a second store (§8.1b). */
  { id: "outreach.log", path: "/outreach/log", label: "Outreach log", section: "needs", parent: "outreach", icon: "scroll-text", appearsWith: "touches" },

  // ── Pipeline
  { id: "pipeline", path: "/pipeline", label: "Pipeline", section: "pipeline", icon: "kanban-square", appearsWith: "opportunities" },

  // ── Learn (kept by name, owner 3 Dec; SPEC §7.1, §6.5)
  { id: "performance", path: "/performance", label: "Performance", section: "performance", icon: "bar-chart-3", appearsWith: "touches" },
  { id: "performance.report", path: "/performance/report", label: "Performance report", section: "performance", parent: "performance" },
  { id: "intelligence", path: "/intelligence", label: "Intelligence", section: "learn", icon: "lightbulb", appearsWith: "opportunities", badge: "ai" },
  { id: "competitors", path: "/competitors", label: "Competitors", section: "learn", icon: "swords", appearsWith: "competitors" },
  { id: "competitors.detail", path: "/competitors/[id]", label: "Competitor", section: "learn", parent: "competitors" },
  /* The Learn stage of §4. */
  { id: "learn", path: "/learn", label: "What we’ve learned", section: "learn", icon: "graduation-cap", appearsWith: "outcomes", badge: "ai" },
  /* The tests behind every learned change (0081, 0082), on their own page. */
  { id: "learn.experiments", path: "/learn/experiments", label: "Experiments", section: "learn", icon: "flask-conical", appearsWith: "experiments" },
  { id: "demand", path: "/demand", label: "Prospect demand", section: "performance", icon: "trending-up", appearsWith: "demand" },
  /* Notes the team taught it. One store, read by both assistant surfaces. */
  { id: "memory", path: "/memory", label: "Memory", section: "learn", icon: "brain", appearsWith: "memories" },
  /* 0089: how much each AI feature may remember. Reached from Memory. */
  { id: "memory.settings", path: "/memory/settings", label: "Memory settings", section: "learn", parent: "memory", icon: "sliders-horizontal" },
  /* Learn → AI Assistant. The same system as the top-bar panel (SPEC §6.5):
     these pages are where it is managed in depth; nothing is stored twice. */
  { id: "assistant", path: "/assistant", label: "Conversations", section: "settings", icon: "messages-square", appearsWith: "conversations", badge: "ai" },
  { id: "assistant.knowledge", path: "/assistant/knowledge", label: "Business knowledge", section: "settings", icon: "building", appearsWith: "conversations" },
  /* Redirects: what it reads is on the page below, with what it does. */
  { id: "assistant.context", path: "/assistant/context", label: "AI context", section: "settings", icon: "eye", parent: "assistant.settings" },
  { id: "assistant.preferences", path: "/assistant/preferences", label: "Preferences & instructions", section: "settings", icon: "sliders-horizontal", appearsWith: "conversations" },
  { id: "assistant.settings", path: "/assistant/settings", label: "What it can do", section: "settings", icon: "eye", appearsWith: "conversations" },

  // ── Exchange (build plan Phase 2), behind `HUNTLOOP_EXCHANGE`
  { id: "exchange", path: "/exchange", label: "Exchange", section: "exchange", icon: "clipboard-list", flag: "exchange" },
  { id: "exchange.new", path: "/exchange/new", label: "New request", section: "exchange", icon: "message-square-plus", flag: "exchange" },
  { id: "exchange.request", path: "/exchange/requests/[id]", label: "Request", section: "exchange", parent: "exchange", flag: "exchange" },
  { id: "exchange.request.compare", path: "/exchange/requests/[id]/compare", label: "Compare", section: "exchange", parent: "exchange.request", flag: "exchange" },
  { id: "exchange.intros", path: "/exchange/intros", label: "Introductions", section: "exchange", icon: "handshake", flag: "exchange" },
  { id: "exchange.intro", path: "/exchange/intros/[id]", label: "Introduction", section: "exchange", parent: "exchange.intros", flag: "exchange" },
  { id: "exchange.updates", path: "/exchange/updates", label: "Updates", section: "exchange", icon: "bell", flag: "exchange" },
  { id: "exchange.supplier", path: "/exchange/supplier", label: "Supplier profile", section: "exchange", icon: "store", flag: "exchange" },
  { id: "exchange.market", path: "/exchange/market", label: "Market demand", section: "exchange", icon: "bar-chart-2", flag: "exchange" },
  { id: "exchange.privacy", path: "/exchange/privacy", label: "Privacy", section: "exchange", icon: "lock", flag: "exchange" },
  { id: "exchange.notifications", path: "/exchange/notifications", label: "Notifications", section: "exchange", icon: "settings", flag: "exchange" },

  // ── Settings (Team and Operate folded in; SPEC §7.1, §7.2)
  { id: "settings.overview", path: "/settings/overview", label: "All settings", section: "settings", icon: "layout-grid" },
  { id: "settings", path: "/settings", label: "General", section: "settings", icon: "building" },
  /* K2: one person's profile and notifications. */
  { id: "settings.you", path: "/settings/you", label: "You", section: "settings", icon: "user-round" },
  /* 0105: one person's permissions, addresses, preview, history and export. */
  { id: "settings.visibility", path: "/settings/visibility", label: "Your data & visibility", section: "settings", icon: "eye" },
  /* 0090: projects inside the workspace, their access and their export. */
  { id: "settings.projects", path: "/settings/projects", label: "Projects", section: "settings", icon: "layers" },
  { id: "team", path: "/team", label: "Team", section: "settings", icon: "users" },
  { id: "team.assignments", path: "/team/assignments", label: "Assignments", section: "settings", parent: "team" },
  { id: "settings.usage", path: "/settings/usage", label: "Usage and spend", section: "settings", icon: "bar-chart-2" },
  /* Admins only; the page says so to anyone else. Reached from Usage. */
  { id: "settings.activity", path: "/settings/activity", label: "Activity log", section: "settings", parent: "settings.usage", icon: "history" },
  /* What you sell and who buys it set every score, so they sit with
     Scoring under "Your market". They lived under Learn → Business
     knowledge with no nav row of their own; that page still links here. */
  { id: "settings.product", path: "/settings/product", label: "What you sell", section: "settings", icon: "package" },
  { id: "settings.icp", path: "/settings/icp", label: "Who buys it", section: "settings", icon: "target", badge: "ai" },
  { id: "settings.mailboxes", path: "/settings/mailboxes", label: "Mailboxes", section: "settings", icon: "mail-check" },
  { id: "settings.sending", path: "/settings/sending", label: "Sending rules", section: "settings", icon: "send" },
  { id: "settings.scoring", path: "/settings/scoring", label: "Scoring", section: "settings", icon: "gauge" },
  { id: "settings.integrations", path: "/settings/integrations", label: "Integrations", section: "settings", icon: "plug" },
  /* 0106: Claude, ChatGPT and other outside assistants. Huntloop's own is under Learn. */
  { id: "settings.assistants", path: "/settings/assistants", label: "Connected assistants", section: "settings", icon: "messages-square" },
  { id: "settings.privacy", path: "/settings/privacy", label: "Data & privacy", section: "settings", icon: "shield-check" },
  /* `JOB-01`. It answers "why has nothing happened": admins only. */
  { id: "ops", path: "/ops", label: "Engine", section: "settings", icon: "activity" },
  { id: "analytics", path: "/analytics", label: "AI spend", section: "settings", icon: "coins" },
];

/*
 * ── Sections ────────────────────────────────────────────────────────────
 *
 * The daily work first, then what you can find, then how it is going
 * (design/calm/PLAN.md). One list instead of a rail and a second menu; what
 * was the second menu is a row of tabs on the page itself.
 */
export const SECTIONS: readonly SectionDef[] = [
  { id: "home", label: "Today", icon: "house", placement: "rail", items: ["dashboard"] },
  { id: "needs", label: "Needs you", icon: "list-todo", placement: "rail", items: ["needs-you", "inbox", "outreach", "outreach.log"] },
  { id: "pipeline", label: "Pipeline", icon: "kanban-square", placement: "rail", items: ["pipeline"] },
  { id: "opportunities", label: "Opportunities", icon: "flame", placement: "rail", heading: "Discover", items: ["opportunities", "matches"] },
  {
    id: "companies",
    label: "Companies",
    icon: "building-2",
    placement: "rail",
    heading: "Discover",
    items: ["companies", "contacts", "contacts.lists", "contacts.network"],
    quiet: ["analyze", "imports"],
  },
  {
    id: "exchange",
    label: "Exchange",
    icon: "arrow-left-right",
    placement: "rail",
    heading: "Discover",
    flag: "exchange",
    items: ["exchange", "exchange.intros", "exchange.supplier", "exchange.market", "exchange.privacy"],
    quiet: ["exchange.new"],
  },
  { id: "performance", label: "Performance", icon: "bar-chart-3", placement: "rail", heading: "Results", items: ["performance", "demand"] },
  {
    id: "learn",
    label: "What we’ve learned",
    icon: "lightbulb",
    placement: "rail",
    heading: "Results",
    items: ["learn", "intelligence", "competitors", "learn.experiments", "memory"],
  },
  /* Settings keeps a list of its own beside its pages: seventeen tabs would
     not be tabs. Admin sits apart, and its pages say so to members. */
  {
    id: "settings",
    label: "Settings",
    icon: "settings",
    placement: "foot",
    items: [
      /* What people come for, then everything else under its own heading. */
      "settings.you",
      "team",
      "settings.icp",
      "settings.mailboxes",
      "settings.usage",
      "ops",
      "settings",
      "settings.visibility",
      "settings.projects",
      "settings.overview",
      "settings.product",
      "settings.scoring",
      "sources",
      "settings.sending",
      "assistant.settings",
      "assistant.knowledge",
      "assistant.preferences",
      "settings.integrations",
      "settings.assistants",
      "settings.privacy",
      "analytics",
    ],
    quiet: ["assistant"],
    groups: {
      settings: "Workspace",
      "settings.product": "Your market",
      "settings.sending": "Outbound",
      "assistant.settings": "Assistant",
      "settings.integrations": "Data and cost",
    },
  },
];

const BY_ID = new Map(ROUTES.map((r) => [r.id, r]));

export function routeById(id: string): RouteDef | undefined {
  return BY_ID.get(id);
}

/** `/opportunities` → `/acme/opportunities`. Only for paths without parameters. */
export function hrefFor(org: string, route: RouteDef): string {
  return `/${org}${route.path}`;
}

/**
 * The route a pathname is on. `/acme/opportunities/123` → `opportunities.detail`.
 * The first segment is the workspace. A literal segment beats a parameter, so
 * `/exchange/new` is never read as a request id.
 */
export function matchRoute(pathname: string): RouteDef | undefined {
  const parts = pathname.split("?")[0]!.split("/").filter(Boolean).slice(1);
  let best: { route: RouteDef; literals: number } | undefined;
  for (const route of ROUTES) {
    const segs = route.path.split("/").filter(Boolean);
    if (segs.length !== parts.length) continue;
    let literals = 0;
    const fits = segs.every((seg, i) => {
      if (/^\[[^\]]+\]$/.test(seg)) return true;
      literals++;
      return seg === parts[i];
    });
    if (fits && (!best || literals > best.literals)) best = { route, literals };
  }
  return best?.route;
}

/** Ids of every route a section holds: its tabs, and the pages opened from Create. */
export function navRouteIds(): Set<string> {
  return new Set(SECTIONS.flatMap((s) => [...s.items, ...(s.quiet ?? [])]));
}

/**
 * The nav row a pathname lights: the route itself when it has a row,
 * otherwise its nearest ancestor that does. So a detail page lights its list,
 * and `/settings/icp` never also lights `/settings`.
 */
export function activeNavRoute(pathname: string): RouteDef | undefined {
  const inNav = navRouteIds();
  let route = matchRoute(pathname);
  const seen = new Set<string>();
  while (route && !inNav.has(route.id) && !seen.has(route.id)) {
    seen.add(route.id);
    route = route.parent ? routeById(route.parent) : undefined;
  }
  return route && inNav.has(route.id) ? route : undefined;
}

export function sectionById(id: SectionId): SectionDef | undefined {
  return SECTIONS.find((s) => s.id === id);
}

/** One step of the location trail. A crumb without `href` is plain text. */
export interface Crumb {
  id: string;
  label: string;
  href?: string;
}

export interface Trail {
  /** The section, plain text: sections have no page of their own. Absent on Home. */
  section?: { id: SectionId; label: string };
  /** The pages above the current one, outermost first, each a link. */
  ancestors: Crumb[];
  /** The page itself. Its label is the registry's; a record page's name comes from its `h1`. */
  current: Crumb;
}

/**
 * Where a pathname is: `Section / Parent page / Current` (PLAN.md §5.3).
 *
 * An ancestor's href is the pathname cut to the ancestor's depth, so a
 * record's parameters carry up: `/acme/exchange/requests/r1/compare` has
 * `/acme/exchange/requests/r1` as its request. `litSection` is the section
 * the sidebar has lit, for the pages that sit in two (Product, ICP).
 */
export function trailFor(pathname: string, litSection?: SectionId): Trail | undefined {
  const route = matchRoute(pathname);
  if (!route) return undefined;
  const parts = pathname.split("?")[0]!.split("/").filter(Boolean);
  const org = parts[0];
  const depth = (r: RouteDef) => r.path.split("/").filter(Boolean).length;
  /* A parent without parameters links to its own path: since the redesign a
     parent need not be a prefix of its child (Who buys it, /settings/icp,
     sits under Business knowledge, /assistant/knowledge). */
  const hrefOf = (r: RouteDef) =>
    r.path.includes("[") ? `/${[org, ...parts.slice(1, 1 + depth(r))].join("/")}` : `/${org}${r.path}`;

  const ancestors: Crumb[] = [];
  const seen = new Set<string>([route.id]);
  for (let p = route.parent ? routeById(route.parent) : undefined; p && !seen.has(p.id); p = p.parent ? routeById(p.parent) : undefined) {
    seen.add(p.id);
    ancestors.unshift({ id: p.id, label: p.label, href: hrefOf(p) });
  }

  const sectionId =
    litSection && [...(sectionById(litSection)?.items ?? []), ...(sectionById(litSection)?.quiet ?? [])].some((id) => id === route.id || ancestors.some((a) => a.id === id))
      ? litSection
      : route.section;
  const section = sectionId === "home" ? undefined : sectionById(sectionId);
  return {
    section: section ? { id: section.id, label: section.label } : undefined,
    ancestors,
    current: { id: route.id, label: route.label, href: hrefOf(route) },
  };
}

/**
 * A route's document title before the root layout's "· Huntloop" template:
 * `Matches · Opportunities`, or `Today` on Today. Generated here so the
 * tab, the nav row and the trail cannot drift apart again (B-5).
 */
export function documentTitle(id: string): string {
  const route = routeById(id);
  if (!route) throw new Error(`No route ${id}`);
  const section = route.section === "home" ? undefined : sectionById(route.section);
  return section && section.label !== route.label ? `${route.label} · ${section.label}` : route.label;
}

/** `export const metadata = routeMetadata("opportunities")` in a page. */
export function routeMetadata(id: string): { title: string } {
  return { title: documentTitle(id) };
}
