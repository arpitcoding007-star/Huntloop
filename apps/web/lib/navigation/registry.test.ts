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

  it("is the seven-section sidebar the redesign approved (SPEC §5)", () => {
    expect(rows(true).rail).toEqual([
      ["home", ["Home /acme/dashboard"]],
      [
        "discover",
        [
          "Opportunities /acme/opportunities",
          "Matches /acme/matches",
          "Companies /acme/companies",
          "Research a company /acme/analyze",
          "Import a list /acme/imports",
          "Searches & sources /acme/sources",
        ],
      ],
      ["contacts", ["People /acme/contacts", "Saved lists /acme/contacts/lists", "Find professionals /acme/contacts/network"]],
      [
        "outreach",
        [
          "Needs you /acme/needs-you (3)",
          "Drafts & campaigns /acme/outreach",
          "Inbox /acme/inbox",
          "Outreach log /acme/outreach/log",
        ],
      ],
      ["pipeline", ["Pipeline /acme/pipeline"]],
      [
        "learn",
        [
          "Performance /acme/performance",
          "Intelligence /acme/intelligence [AI]",
          "Competitors /acme/competitors",
          "What we’ve learned /acme/learn [AI]",
          "Experiments /acme/learn/experiments",
          "Prospect demand /acme/demand",
          "Memory /acme/memory",
          "Conversations /acme/assistant [AI]",
          "Business knowledge /acme/assistant/knowledge",
          "Preferences & instructions /acme/assistant/preferences",
          "What it can do /acme/assistant/settings",
        ],
      ],
      [
        "exchange",
        [
          "My requests /acme/exchange",
          "New request /acme/exchange/new",
          "Introductions /acme/exchange/intros",
          "Supplier profile /acme/exchange/supplier",
          "Market demand /acme/exchange/market",
          "Privacy /acme/exchange/privacy",
        ],
      ],
    ]);
    expect(rows(true).foot).toEqual([
      [
        "settings",
        [
          "Overview /acme/settings/overview",
          "General /acme/settings",
          "You /acme/settings/you",
          "Your data & visibility /acme/settings/visibility",
          "Projects /acme/settings/projects",
          "Team /acme/team",
          "Usage & activity /acme/settings/usage",
          "What you sell /acme/settings/product",
          "Who buys it /acme/settings/icp [AI]",
          "Scoring /acme/settings/scoring",
          "Mailboxes & domains /acme/settings/mailboxes",
          "Sending rules /acme/settings/sending",
          "Integrations /acme/settings/integrations",
          "Connected assistants /acme/settings/assistants",
          "Data & privacy /acme/settings/privacy",
          "Engine /acme/ops",
          "AI spend /acme/analytics",
        ],
      ],
    ]);
  });

  it("heads the AI Assistant pages in Learn, and the Settings groups", () => {
    const { sections, footerSections } = buildNav({ org: "acme", flags: { exchange: false }, needsYou: 0, holds: null });
    const learn = sections.find((s) => s.id === "learn")!;
    expect(learn.items.find((i) => i.href.endsWith("/assistant"))?.group).toBe("AI Assistant");
    const settings = footerSections.find((s) => s.id === "settings")!;
    expect(settings.items.find((i) => i.href.endsWith("/settings/mailboxes"))?.group).toBe("Outbound");
    expect(settings.items.find((i) => i.href.endsWith("/settings/product"))?.group).toBe("Your market");
    expect(settings.items.find((i) => i.href.endsWith("/settings/integrations"))?.group).toBe("Data");
  });

  it("leaves the Exchange out entirely while its flag is off", () => {
    const ids = rows(false).rail.map(([id]) => id);
    expect(ids).not.toContain("exchange");
    expect(rows(false).rail.flatMap(([, items]) => items).join(" ")).not.toContain("/exchange");
  });

  it("marks the Needs-you count as waiting on the person, and drops it when unknown", () => {
    const needs = (n: number | null) =>
      rows(false, n).sections.find((s) => s.id === "outreach")!.items.find((i) => i.href.endsWith("/needs-you"))!;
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

  it("gives Home no section, and a top-level page its section only", () => {
    expect(show("/acme/dashboard")).toEqual(["-", "Home /acme/dashboard"]);
    expect(show("/acme/opportunities")).toEqual(["Discover", "Opportunities /acme/opportunities"]);
  });

  it("links each page above a child or a record, carrying the record's id up", () => {
    expect(show("/acme/outreach/log")).toEqual(["Outreach", "Drafts & campaigns /acme/outreach", "Outreach log /acme/outreach/log"]);
    expect(show("/acme/opportunities/alphio-ai")).toEqual([
      "Discover",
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
    expect(show("/acme/settings/activity")).toEqual(["Settings", "Usage & activity /acme/settings/usage", "Activity log /acme/settings/activity"]);
    expect(show("/acme/settings/activity", "learn")?.[0]).toBe("Settings");
    expect(show("/acme/opportunities", "settings")?.[0]).toBe("Discover");
  });

  it("knows nothing outside the registry", () => {
    expect(trailFor("/acme/nope")).toBeUndefined();
  });
});

describe("documentTitle", () => {
  it("is the page and its section, without repeating a name", () => {
    expect(documentTitle("opportunities")).toBe("Opportunities · Discover");
    expect(documentTitle("dashboard")).toBe("Home");
    expect(documentTitle("settings.privacy")).toBe("Data & privacy · Settings");
    expect(() => documentTitle("nope")).toThrow();
  });
});

describe("the menu, before a workspace holds anything (plan §4)", () => {
  const nav = (holds: Parameters<typeof buildNav>[0]["holds"]) => buildNav({ org: "acme", flags: {}, needsYou: 0, holds });
  const places = (holds: Parameters<typeof nav>[0]) => nav(holds).sections.map((s) => s.label);
  const rows = (holds: Parameters<typeof nav>[0], id: string) => nav(holds).sections.find((s) => s.id === id)?.items.map((i) => i.label);
  const everything = (n: ReturnType<typeof nav>) => [...n.sections, ...n.footerSections].flatMap((s) => s.items.map((i) => i.href)).sort();

  it("is Home, Discover, Outreach and Settings, with the rest in one place", () => {
    expect(places([])).toEqual(["Home", "Discover", "Outreach", "More"]);
    expect(nav([]).footerSections.map((s) => s.label)).toEqual(["Settings"]);
    expect(rows([], "discover")).toEqual(["Opportunities", "Companies", "Research a company", "Import a list", "Searches & sources"]);
    expect(rows([], "outreach")).toEqual(["Needs you", "Drafts & campaigns"]);
  });

  it("loses no page: whatever a workspace holds, every row is somewhere, once", () => {
    const all = everything(nav(null));
    for (const holds of [[], ["people"], ["opportunities", "messages"], ["competitors", "memories", "outcomes"]] as const) {
      expect(everything(nav(holds)), holds.join()).toEqual(all);
    }
  });

  it("moves a page to its own place once there is something in it", () => {
    expect(places(["people"])).toContain("Contacts");
    expect(rows(["people"], "contacts")).toEqual(["People"]);
    expect(rows(["opportunities"], "pipeline")).toEqual(["Pipeline"]);
    expect(rows(["competitors"], "learn")).toEqual(["Competitors"]);
    expect(rows(["competitors"], "more")).not.toContain("Competitors");
  });

  it("puts single pages first and heads the rest with their section", () => {
    const more = nav([]).sections.find((s) => s.id === "more")!.items;
    expect(more.slice(0, 2).map((i) => [i.label, i.group])).toEqual([["Matches", undefined], ["Pipeline", undefined]]);
    expect([...new Set(more.slice(2).map((i) => i.group))]).toEqual(["Contacts", "Outreach", "Learn"]);
  });

  it("keeps the AI Assistant heading over whichever of its pages are shown", () => {
    const learn = nav(["competitors", "conversations"]).sections.find((s) => s.id === "learn")!.items;
    expect(learn.map((i) => [i.label, i.group])).toEqual([
      ["Competitors", undefined],
      ["Conversations", "AI Assistant"],
      ["Business knowledge", "AI Assistant"],
      ["Preferences & instructions", "AI Assistant"],
      ["What it can do", "AI Assistant"],
    ]);
  });

  it("does not make a place for one page left over", () => {
    const grown = ["people", "lists", "opportunities", "messages", "touches", "outcomes", "competitors", "experiments", "demand", "memories", "conversations"] as const;
    expect(places(grown)).not.toContain("More");
    expect(rows(grown, "contacts")).toEqual(["People", "Saved lists", "Find professionals"]);
  });

  it("shows everything when what it holds is not known", () => {
    expect(places(null)).toEqual(["Home", "Discover", "Contacts", "Outreach", "Pipeline", "Learn"]);
  });
});
