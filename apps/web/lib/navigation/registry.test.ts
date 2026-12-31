import { describe, expect, it } from "vitest";
import { buildNav } from "./nav";
import { NAV_ICONS } from "./icons";
import { ROUTES, SECTIONS, activeNavRoute, documentTitle, matchRoute, navRouteIds, routeById, trailFor } from "./registry";

/*
 * The registry replaced the nav array that lived in OrgShell. `audit.mjs`
 * checks it against the file tree (NAV-01, NAV-04); these check it against
 * itself, and that the sidebar built from it is the sidebar that was there.
 */

describe("the route registry", () => {
  it("names every route and path once", () => {
    const ids = ROUTES.map((r) => r.id);
    const paths = ROUTES.map((r) => r.path);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("points every parent and every section item at a route that exists", () => {
    for (const r of ROUTES) if (r.parent) expect(routeById(r.parent), `${r.id}.parent`).toBeDefined();
    for (const s of SECTIONS) {
      expect(s.items.length, s.id).toBeGreaterThan(0);
      for (const id of s.items) expect(routeById(id), `${s.id} → ${id}`).toBeDefined();
    }
  });

  it("gives every nav route an icon, and every icon a component", () => {
    for (const id of navRouteIds()) {
      const icon = routeById(id)!.icon;
      expect(icon, id).toBeDefined();
      expect(NAV_ICONS[icon!], id).toBeDefined();
    }
    for (const s of SECTIONS) expect(NAV_ICONS[s.icon], s.id).toBeDefined();
  });

  it("files every route under a section that exists", () => {
    const sections = new Set(SECTIONS.map((s) => s.id));
    for (const r of ROUTES) expect(sections.has(r.section), r.id).toBe(true);
  });
});

describe("matchRoute", () => {
  it("reads the workspace off the front and matches the rest", () => {
    expect(matchRoute("/acme/dashboard")?.id).toBe("dashboard");
    expect(matchRoute("/acme/opportunities")?.id).toBe("opportunities");
    expect(matchRoute("/acme/opportunities/alphio-ai")?.id).toBe("opportunities.detail");
    expect(matchRoute("/acme/exchange/requests/r1/compare")?.id).toBe("exchange.request.compare");
  });

  it("prefers a literal segment to a parameter", () => {
    expect(matchRoute("/acme/exchange/new")?.id).toBe("exchange.new");
    expect(matchRoute("/acme/outreach/log")?.id).toBe("outreach.log");
  });

  it("matches nothing it does not know", () => {
    expect(matchRoute("/acme")).toBeUndefined();
    expect(matchRoute("/acme/nope")).toBeUndefined();
    expect(matchRoute("/acme/opportunities/a/b")).toBeUndefined();
  });
});

describe("activeNavRoute", () => {
  it("lights the route's own row", () => {
    expect(activeNavRoute("/acme/settings/icp")?.id).toBe("settings.icp");
    expect(activeNavRoute("/acme/settings/mailboxes")?.id).toBe("settings.mailboxes");
    expect(activeNavRoute("/acme/settings")?.id).toBe("settings");
  });

  it("lights the nearest ancestor with a row on a detail page", () => {
    expect(activeNavRoute("/acme/opportunities/alphio-ai")?.id).toBe("opportunities");
    expect(activeNavRoute("/acme/competitors/c1")?.id).toBe("competitors");
    expect(activeNavRoute("/acme/performance/report")?.id).toBe("performance");
    expect(activeNavRoute("/acme/exchange/requests/r1/compare")?.id).toBe("exchange");
    expect(activeNavRoute("/acme/exchange/intros/i1")?.id).toBe("exchange.intros");
  });

  it("lights nothing off the map", () => {
    expect(activeNavRoute("/acme/nope")).toBeUndefined();
  });
});

describe("buildNav", () => {
  const rows = (exchange: boolean, needsYou: number | null = 3) => {
    const { sections, footerSections } = buildNav({ org: "acme", flags: { exchange }, needsYou, holds: null });
    const flat = (list: typeof sections) =>
      list.map((s) => [
        s.id,
        s.items.map((i) => `${i.label} ${i.href}${i.badge ? ` [${i.badge.label}]` : ""}${i.count !== undefined ? ` (${i.count})` : ""}`),
      ]);
    return { rail: flat(sections), foot: flat(footerSections), sections };
  };

  it("is one row per place, its pages in tab order (design/calm/PLAN.md)", () => {
    expect(rows(true).rail).toEqual([
      ["home", ["Today /acme/dashboard"]],
      ["needs", ["Needs you /acme/needs-you (3)", "Inbox /acme/inbox", "Drafts & campaigns /acme/outreach", "Outreach log /acme/outreach/log"]],
      ["pipeline", ["Pipeline /acme/pipeline"]],
      ["opportunities", ["Opportunities /acme/opportunities", "Matches /acme/matches"]],
      ["companies", ["Companies /acme/companies", "People /acme/contacts", "Saved lists /acme/contacts/lists", "Find professionals /acme/contacts/network"]],
      [
        "exchange",
        ["My requests /acme/exchange", "Introductions /acme/exchange/intros", "Supplier profile /acme/exchange/supplier", "Market demand /acme/exchange/market", "Privacy /acme/exchange/privacy"],
      ],
      ["performance", ["Performance /acme/performance", "Prospect demand /acme/demand"]],
      [
        "learn",
        ["What we’ve learned /acme/learn [AI]", "Intelligence /acme/intelligence [AI]", "Competitors /acme/competitors", "Experiments /acme/learn/experiments", "Memory /acme/memory"],
      ],
    ]);
    expect(rows(true).foot).toEqual([
      [
        "settings",
        [
          "You /acme/settings/you",
          "Team /acme/team",
          "Who buys it /acme/settings/icp [AI]",
          "Mailboxes /acme/settings/mailboxes",
          "Usage and spend /acme/settings/usage",
          "Engine /acme/ops",
          "General /acme/settings",
          "Your data & visibility /acme/settings/visibility",
          "Projects /acme/settings/projects",
          "Overview /acme/settings/overview",
          "What you sell /acme/settings/product",
          "Scoring /acme/settings/scoring",
          "Searches & sources /acme/sources",
          "Sending rules /acme/settings/sending",
          "What it can do /acme/assistant/settings",
          "Business knowledge /acme/assistant/knowledge",
          "Preferences & instructions /acme/assistant/preferences",
          "Integrations /acme/settings/integrations",
          "Connected assistants /acme/settings/assistants",
          "Data & privacy /acme/settings/privacy",
          "AI spend /acme/analytics",
        ],
      ],
    ]);
  });

  it("keeps the pages that open from Create or the assistant out of the tabs, and findable", () => {
    const { sections, footerSections } = buildNav({ org: "acme", flags: { exchange: true }, needsYou: 0, holds: null });
    const quiet = (id: string) => [...sections, ...footerSections].find((s) => s.id === id)!.quiet?.map((i) => i.label);
    expect(quiet("companies")).toEqual(["Research a company", "Import a list"]);
    expect(quiet("exchange")).toEqual(["New request"]);
    expect(quiet("settings")).toEqual(["Conversations"]);
  });

  it("leaves no page of the registry without a way to it", () => {
    /* Every route is a tab, a quiet page, or under a parent that is one. */
    const inNav = navRouteIds();
    for (const r of ROUTES) {
      let at: typeof r | undefined = r;
      while (at && !inNav.has(at.id)) at = at.parent ? routeById(at.parent) : undefined;
      if (["updates", "whats-new", "exchange.updates", "exchange.notifications"].includes(r.id)) continue; // the bell, the account menu, and two old addresses that redirect
      expect(at, r.id).toBeDefined();
    }
  });

  it("heads the groups in Settings' own list", () => {
    const { footerSections } = buildNav({ org: "acme", flags: { exchange: false }, needsYou: 0, holds: null });
    const settings = footerSections.find((s) => s.id === "settings")!;
    const group = (end: string) => settings.items.find((i) => i.href.endsWith(end))?.group;
    expect(group("/settings/mailboxes")).toBeUndefined();
    expect(group("/settings/sending")).toBe("Outbound");
    expect(group("/settings/product")).toBe("Your market");
    expect(group("/sources")).toBe("Your market");
    expect(group("/assistant/knowledge")).toBe("Assistant");
    expect(group("/settings/integrations")).toBe("Data and cost");
    expect(group("/ops")).toBeUndefined();
  });

  it("leaves the Exchange out entirely while its flag is off", () => {
    const ids = rows(false).rail.map(([id]) => id);
    expect(ids).not.toContain("exchange");
    expect(rows(false).rail.flatMap(([, items]) => items).join(" ")).not.toContain("/exchange");
  });

  it("marks the Needs-you count as waiting on the person, and drops it when unknown", () => {
    const needs = (n: number | null) =>
      rows(false, n).sections.find((s) => s.id === "needs")!.items.find((i) => i.href.endsWith("/needs-you"))!;
    expect(needs(4)).toMatchObject({ count: 4, countTone: "attention" });
    expect(needs(0)).toMatchObject({ count: 0 });
    /* Null is "could not be read": no badge, never a false zero (PANEL-106). */
    expect(needs(null).count).toBeUndefined();
  });
});

describe("trailFor (the location trail, PLAN.md §5.3)", () => {
  const show = (pathname: string, lit?: Parameters<typeof trailFor>[1]) => {
    const t = trailFor(pathname, lit);
    if (!t) return undefined;
    return [t.section?.label ?? "-", ...t.ancestors.map((a) => `${a.label} ${a.href}`), `${t.current.label} ${t.current.href}`];
  };

  it("gives Today no section, and a top-level page its section only", () => {
    expect(show("/acme/dashboard")).toEqual(["-", "Today /acme/dashboard"]);
    expect(show("/acme/opportunities")).toEqual(["Opportunities", "Opportunities /acme/opportunities"]);
  });

  it("links each page above a child or a record, carrying the record's id up", () => {
    expect(show("/acme/outreach/log")).toEqual(["Needs you", "Drafts & campaigns /acme/outreach", "Outreach log /acme/outreach/log"]);
    expect(show("/acme/opportunities/alphio-ai")).toEqual([
      "Opportunities",
      "Opportunities /acme/opportunities",
      "Opportunity /acme/opportunities/alphio-ai",
    ]);
    expect(show("/acme/exchange/requests/r1/compare")).toEqual([
      "Exchange",
      "My requests /acme/exchange",
      "Request /acme/exchange/requests/r1",
      "Compare /acme/exchange/requests/r1/compare",
    ]);
  });

  it("links a parent that is not a prefix of its child, and ignores a lit section that does not hold the page", () => {
    expect(show("/acme/settings/activity")).toEqual(["Settings", "Usage and spend /acme/settings/usage", "Activity log /acme/settings/activity"]);
    expect(show("/acme/settings/activity", "learn")?.[0]).toBe("Settings");
    expect(show("/acme/opportunities", "settings")?.[0]).toBe("Opportunities");
  });

  it("knows nothing outside the registry", () => {
    expect(trailFor("/acme/nope")).toBeUndefined();
  });
});

describe("documentTitle", () => {
  it("is the page and its section, without repeating a name", () => {
    expect(documentTitle("opportunities")).toBe("Opportunities");
    expect(documentTitle("matches")).toBe("Matches · Opportunities");
    expect(documentTitle("dashboard")).toBe("Today");
    expect(documentTitle("settings.privacy")).toBe("Data & privacy · Settings");
    expect(() => documentTitle("nope")).toThrow();
  });
});

describe("the menu, before a workspace holds anything", () => {
  const nav = (holds: Parameters<typeof buildNav>[0]["holds"]) => buildNav({ org: "acme", flags: {}, needsYou: 0, holds });
  const PLACES = ["Today", "Needs you", "Pipeline", "Opportunities", "Companies", "Performance", "What we’ve learned"];
  const rows = (holds: Parameters<typeof nav>[0], id: string, later: boolean) =>
    nav(holds)
      .sections.find((s) => s.id === id)!
      .items.filter((i) => Boolean(i.later) === later)
      .map((i) => i.label);

  it("is the same list for everyone, so a place never moves", () => {
    for (const holds of [null, [], ["people"], ["competitors", "memories"]] as const) {
      expect(nav(holds).sections.map((s) => s.label)).toEqual(PLACES);
      expect(nav(holds).footerSections.map((s) => s.label)).toEqual(["Settings"]);
    }
  });

  it("keeps a page with nothing in it behind its place's title", () => {
    expect(rows([], "companies", false)).toEqual(["Companies"]);
    expect(rows([], "companies", true)).toEqual(["People", "Saved lists", "Find professionals"]);
    expect(rows(["people"], "companies", false)).toEqual(["Companies", "People"]);
    /* The first page is where the row leads, so it never waits. */
    expect(rows([], "learn", false)).toEqual(["What we’ve learned"]);
  });

  it("shows everything when what it holds is not known", () => {
    expect(nav(null).sections.flatMap((s) => s.items).some((i) => i.later)).toBe(false);
  });
});
