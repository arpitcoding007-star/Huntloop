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

/** The stages of the loop, plus Home and Settings. */
export type SectionId =
  | "home"
  | "hunt"
  | "engage"
  | "learn"
  | "exchange"
  | "company"
  | "team"
  | "operate"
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
  | "zap";

/** A deployment flag that hides a route, and any section made of it, entirely. */
export type FlagKey = "exchange";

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
  count?: "needsYou";
  /** Absent, not greyed out, while the flag is off. */
  flag?: FlagKey;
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
  /** The rail caption, one short word. */
  label: string;
  /** One line under the panel's title. */
  description?: string;
  icon: IconKey;
  /** The rail, or pinned to its foot. */
  placement: "rail" | "foot";
  flag?: FlagKey;
  /**
   * Route ids, in panel order. A route may sit in two sections (Product and
   * ICP are under Company and Settings); the Sidebar keeps whichever section
   * you came from lit.
   */
  items: readonly string[];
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
     view *of* the loop. As a one-item section it has no panel, so the
     Command Center gets the full width. */
  { id: "dashboard", path: "/dashboard", label: "Command Center", section: "home", icon: "zap" },
  /* The bell's full page (PLAN.md §5.6). No nav row: the bell is its door. */
  { id: "updates", path: "/updates", label: "Updates", section: "home" },
  /* The changelog, from the More menu (D-7). No nav row. */
  { id: "whats-new", path: "/whats-new", label: "What’s new", section: "home" },

  // ── Hunt
  { id: "opportunities", path: "/opportunities", label: "Opportunities", section: "hunt", icon: "flame" },
  { id: "opportunities.detail", path: "/opportunities/[id]", label: "Opportunity", section: "hunt", parent: "opportunities" },
  { id: "companies", path: "/companies", label: "Companies", section: "hunt", icon: "building-2" },
  { id: "companies.detail", path: "/companies/[id]", label: "Company", section: "hunt", parent: "companies" },
  /* Its own entry (§17): "is this actually a good lead?" is a top-level job,
     not a filter on a list. */
  { id: "analyze", path: "/analyze", label: "Analyze a URL", section: "hunt", icon: "globe" },
  { id: "imports", path: "/imports", label: "Imports", section: "hunt", icon: "upload" },

  // ── Engage
  /* First in Engage because it is the work itself: the ranked queue of
     replies, drafts, due steps and quiet accounts (0037). The count is the
     same number the dashboard rail shows. */
  { id: "needs-you", path: "/needs-you", label: "Needs you", section: "engage", icon: "list-todo", count: "needsYou" },
  { id: "outreach", path: "/outreach", label: "Outreach", section: "engage", icon: "send" },
  /* Every reach-out on every channel, with what came of it: a view over the
     activity ledger, not a second store (§8.1b). */
  { id: "outreach.log", path: "/outreach/log", label: "Outreach log", section: "engage", parent: "outreach", icon: "scroll-text" },
  /* No count until something counts it. "12" was a fixture, and an unread
     badge that is always 12 is a notification about nothing: worse than
     none, because it is the one number a user learns to stop reading. */
  { id: "inbox", path: "/inbox", label: "Inbox", section: "engage", icon: "inbox" },
  { id: "pipeline", path: "/pipeline", label: "Pipeline", section: "engage", icon: "kanban-square" },

  // ── Learn
  /* M-11: "Analytics" opened a page that only reported model spend.
     Performance is the outcome analytics the label promised; spend moved to
     Operate, where it is the engine's running cost. */
  { id: "performance", path: "/performance", label: "Performance", section: "learn", icon: "bar-chart-3" },
  { id: "performance.report", path: "/performance/report", label: "Performance report", section: "learn", parent: "performance" },
  /* P4: questions about the workspace, answered from its own records. */
  { id: "assistant", path: "/assistant", label: "Ask Huntloop", section: "learn", icon: "messages-square", badge: "ai" },
  { id: "intelligence", path: "/intelligence", label: "Intelligence", section: "learn", icon: "lightbulb", badge: "ai" },
  /* The Learn stage of §4, which had no destination until the analysis
     behind it existed. */
  { id: "learn", path: "/learn", label: "What we’ve learned", section: "learn", icon: "graduation-cap", badge: "ai" },
  { id: "memory", path: "/memory", label: "Memory", section: "learn", icon: "brain" },
  /* P6: what prospects ask for, grouped into a roadmap. */
  { id: "demand", path: "/demand", label: "Prospect demand", section: "learn", icon: "layers" },

  // ── Exchange (build plan Phase 2), behind `HUNTLOOP_EXCHANGE`
  { id: "exchange", path: "/exchange", label: "My requests", section: "exchange", icon: "clipboard-list", flag: "exchange" },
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

  // ── Company
  { id: "settings.product", path: "/settings/product", label: "Product", section: "company", icon: "package" },
  { id: "settings.icp", path: "/settings/icp", label: "ICP", section: "company", icon: "target", badge: "ai" },
  /* Promoted to a first-class destination (§10): accepting, removing and
     adding sources is a confirmed requirement, not a settings sub-page. */
  { id: "sources", path: "/sources", label: "Sources", section: "company", icon: "radar" },
  { id: "competitors", path: "/competitors", label: "Competitors", section: "company", icon: "swords" },
  { id: "competitors.detail", path: "/competitors/[id]", label: "Competitor", section: "company", parent: "competitors" },

  // ── Team
  { id: "team", path: "/team", label: "Members", section: "team", icon: "users" },
  { id: "team.assignments", path: "/team/assignments", label: "Assignments", section: "team", icon: "user-check" },

  // ── Operate
  /* `JOB-01`. It answers "why has nothing happened", which is a question
     asked occasionally and urgently. */
  { id: "ops", path: "/ops", label: "Engine", section: "operate", icon: "activity" },
  { id: "analytics", path: "/analytics", label: "AI spend", section: "operate", icon: "coins" },

  // ── Settings
  { id: "settings", path: "/settings", label: "General", section: "settings", icon: "building" },
  /* K2: one person's preferences and what Huntloop learned about them. */
  { id: "settings.you", path: "/settings/you", label: "You", section: "settings", icon: "user-round" },
  { id: "settings.scoring", path: "/settings/scoring", label: "Scoring", section: "settings", icon: "gauge" },
  { id: "settings.integrations", path: "/settings/integrations", label: "Integrations", section: "settings", icon: "plug" },
  /* Admins only; the page says so to anyone else. */
  { id: "settings.activity", path: "/settings/activity", label: "Activity log", section: "settings", icon: "history" },
  { id: "settings.privacy", path: "/settings/privacy", label: "Data & privacy", section: "settings", icon: "shield-check" },
];

/*
 * ── Sections ────────────────────────────────────────────────────────────
 *
 * Two levels: the rail carries the stages of the loop, and the panel beside
 * it the pages of whichever stage you are in.
 */
export const SECTIONS: readonly SectionDef[] = [
  { id: "home", label: "Home", icon: "house", placement: "rail", items: ["dashboard"] },
  {
    id: "hunt",
    label: "Hunt",
    description: "Find and qualify the accounts worth pursuing.",
    icon: "crosshair",
    placement: "rail",
    items: ["opportunities", "companies", "analyze", "imports"],
  },
  {
    id: "engage",
    label: "Engage",
    description: "Reach out, follow up and move deals forward.",
    icon: "messages-square",
    placement: "rail",
    items: ["needs-you", "outreach", "outreach.log", "inbox", "pipeline"],
  },
  {
    id: "learn",
    label: "Learn",
    description: "What the loop is teaching you.",
    icon: "sparkles",
    placement: "rail",
    items: ["performance", "assistant", "intelligence", "learn", "memory", "demand"],
  },
  /* Absent, not greyed out, while the flag is off: a section nobody can use
     yet is a promise the product has not made. */
  {
    id: "exchange",
    label: "Exchange",
    description: "Say what you need, and see who can supply it.",
    icon: "arrow-left-right",
    placement: "rail",
    flag: "exchange",
    items: [
      "exchange",
      "exchange.new",
      "exchange.intros",
      "exchange.supplier",
      "exchange.market",
      "exchange.privacy",
    ],
  },
  {
    id: "company",
    label: "Company",
    description: "What you sell, and who you sell it to.",
    icon: "building-2",
    placement: "rail",
    items: ["settings.product", "settings.icp", "sources", "competitors"],
  },
  {
    id: "team",
    label: "Team",
    description: "Who is in this workspace, and who owns what.",
    icon: "users",
    placement: "rail",
    items: ["team", "team.assignments"],
  },
  {
    id: "operate",
    label: "Operate",
    description: "Is the engine running, and what is it costing?",
    icon: "activity",
    placement: "rail",
    items: ["ops", "analytics"],
  },
  /* At the foot of the rail rather than among the stages: it is where you go
     to change the loop, not a stage of it. Its panel replaced the tab row the
     settings pages used to carry, so Product and ICP appear here and under
     Company. */
  {
    id: "settings",
    label: "Settings",
    description: "How this workspace is set up.",
    icon: "settings",
    placement: "foot",
    items: [
      "settings",
      "settings.you",
      "settings.product",
      "settings.icp",
      "settings.scoring",
      "settings.integrations",
      "settings.activity",
      "settings.privacy",
    ],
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

/** Ids of every route that has a nav row, in any section. */
export function navRouteIds(): Set<string> {
  return new Set(SECTIONS.flatMap((s) => s.items));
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
  const hrefOf = (r: RouteDef) => `/${[org, ...parts.slice(1, 1 + depth(r))].join("/")}`;

  const ancestors: Crumb[] = [];
  const seen = new Set<string>([route.id]);
  for (let p = route.parent ? routeById(route.parent) : undefined; p && !seen.has(p.id); p = p.parent ? routeById(p.parent) : undefined) {
    seen.add(p.id);
    ancestors.unshift({ id: p.id, label: p.label, href: hrefOf(p) });
  }

  const sectionId =
    litSection && sectionById(litSection)?.items.some((id) => id === route.id || ancestors.some((a) => a.id === id))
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
 * `Opportunities · Hunt`, or `Command Center` on Home. Generated here so the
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
