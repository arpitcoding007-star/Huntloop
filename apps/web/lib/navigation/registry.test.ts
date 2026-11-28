import { describe, expect, it } from "vitest";
import { buildNav } from "./nav";
import { NAV_ICONS } from "./icons";
import { ROUTES, SECTIONS, activeNavRoute, matchRoute, navRouteIds, routeById } from "./registry";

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
    const { sections, footerSections } = buildNav({ org: "acme", flags: { exchange }, needsYou });
    const flat = (list: typeof sections) =>
      list.map((s) => [
        s.id,
        s.items.map((i) => `${i.label} ${i.href}${i.badge ? ` [${i.badge.label}]` : ""}${i.count !== undefined ? ` (${i.count})` : ""}`),
      ]);
    return { rail: flat(sections), foot: flat(footerSections), sections };
  };

  it("is the sidebar OrgShell used to build by hand", () => {
    expect(rows(true).rail).toEqual([
      ["home", ["Command Center /acme/dashboard"]],
      [
        "hunt",
        [
          "Opportunities /acme/opportunities",
          "Companies /acme/companies",
          "Analyze a URL /acme/analyze",
          "Imports /acme/imports",
        ],
      ],
      [
        "engage",
        [
          "Needs you /acme/needs-you (3)",
          "Outreach /acme/outreach",
          "Outreach log /acme/outreach/log",
          "Inbox /acme/inbox",
          "Pipeline /acme/pipeline",
        ],
      ],
      [
        "learn",
        [
          "Performance /acme/performance",
          "Ask Huntloop /acme/assistant [AI]",
          "Intelligence /acme/intelligence [AI]",
          "What we've learned /acme/learn [AI]",
          "Memory /acme/memory",
          "Prospect demand /acme/demand",
        ],
      ],
      [
        "exchange",
        [
          "My requests /acme/exchange",
          "New request /acme/exchange/new",
          "Introductions /acme/exchange/intros",
          "Updates /acme/exchange/updates",
          "Supplier profile /acme/exchange/supplier",
          "Market demand /acme/exchange/market",
          "Exchange privacy /acme/exchange/privacy",
          "Exchange notifications /acme/exchange/notifications",
        ],
      ],
      [
        "company",
        [
          "Product /acme/settings/product",
          "ICP /acme/settings/icp [AI]",
          "Sources /acme/sources",
          "Competitors /acme/competitors",
        ],
      ],
      ["team", ["Members /acme/team", "Assignments /acme/team/assignments"]],
      ["operate", ["Engine /acme/ops", "AI spend /acme/analytics"]],
    ]);
    expect(rows(true).foot).toEqual([
      [
        "settings",
        [
          "General /acme/settings",
          "You /acme/settings/you",
          "Product /acme/settings/product",
          /* The one difference from the hand-built nav: the badge belongs to
             the route, so ICP is marked as AI under Settings too. */
          "ICP /acme/settings/icp [AI]",
          "Scoring /acme/settings/scoring",
          "Integrations /acme/settings/integrations",
          "Activity log /acme/settings/activity",
          "Data & privacy /acme/settings/privacy",
        ],
      ],
    ]);
  });

  it("leaves the Exchange out entirely while its flag is off", () => {
    const ids = rows(false).rail.map(([id]) => id);
    expect(ids).not.toContain("exchange");
    expect(rows(false).rail.flatMap(([, items]) => items).join(" ")).not.toContain("/exchange");
  });

  it("marks the Needs-you count as waiting on the person, and drops it when unknown", () => {
    const needs = (n: number | null) =>
      rows(false, n).sections.find((s) => s.id === "engage")!.items.find((i) => i.href.endsWith("/needs-you"))!;
    expect(needs(4)).toMatchObject({ count: 4, countTone: "attention" });
    expect(needs(0)).toMatchObject({ count: 0 });
    /* Null is "could not be read": no badge, never a false zero (PANEL-106). */
    expect(needs(null).count).toBeUndefined();
  });
});
