import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Flame } from "lucide-react";
import { SectionList, Sidebar, type NavSection } from "./Sidebar";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

/**
 * FEAT-01 — the `unbuilt` mechanism, tested where it lives.
 *
 * ── Why this moved here ──────────────────────────────────────────────────
 *
 * The guarantee used to be asserted end-to-end, by a Playwright test that
 * counted the `aria-disabled` items in the running app's sidebar and required
 * at least one. That worked while most of the nav was unbuilt. It stopped
 * working the moment the last destination was built — the count went to zero
 * and the test failed against an app that had got *better*.
 *
 * The mechanism still has to work: the next destination added to the §45
 * surface map will be a label before it is a page, and if `unbuilt` has
 * quietly rotted in the meantime it will ship as a link onto a 404, which is
 * the §7 failure the flag exists to prevent.
 *
 * So the assertion belongs to the component, where an unbuilt item can be
 * rendered on purpose rather than waited for. The browser test keeps the
 * weaker invariant — *if* the app renders one, it is not a link — which is
 * now vacuously true and will start meaning something again on its own.
 */

const sections: NavSection[] = [
  {
    id: "opportunities",
    label: "Opportunities",
    icon: Flame,
    // `icon` is required on NavItem — the rail renders it when collapsed, so
    // an item without one has nothing to show at the width where the label
    // is gone. One icon for both items is enough; none of this is about which.
    items: [
      { label: "Opportunities", href: "/acme/opportunities", icon: Flame },
    ],
  },
  { id: "companies", label: "Companies", icon: Flame, items: [{ label: "Companies", href: "/acme/companies", icon: Flame, unbuilt: true }] },
];

/**
 * `activeHref` is required by `SidebarProps`, and it is pointed at the built
 * item on purpose: the last test asserts that marking one item unbuilt does
 * not disturb its neighbour, and the active item is the neighbour most likely
 * to be disturbed.
 */
const renderSidebar = () =>
  render(<Sidebar sections={sections} activeHref="/acme/opportunities" />);

describe("an unbuilt destination", () => {
  it("is not a link", () => {
    // The whole point. A link onto a route that does not exist is the app
    // asserting a capability it does not have.
    renderSidebar();

    expect(screen.getByRole("link", { name: /^opportunities$/i })).toHaveProperty("href");
    expect(screen.queryByRole("link", { name: /companies/i })).toBeNull();
  });

  it("stays out of the tab order", () => {
    /*
     * A keyboard user who can reach it has nowhere to go, which is worse than
     * not being able to reach it at all — they cannot tell "not built" from
     * "broken", and they have spent a Tab stop finding out.
     */
    renderSidebar();

    const item = screen.getByText("Companies").closest("[aria-disabled]");
    expect(item).not.toBeNull();
    expect(item!.getAttribute("tabindex")).not.toBe("0");
    expect(item!.getAttribute("href")).toBeNull();
  });

  it("says it is not built, rather than looking merely disabled", () => {
    /*
     * A greyed-out control with no reason is the question NAV-03 exists to
     * stop shipping. The explanation rides on `title`, which is what gives the
     * span its accessible name — the visual "Soon" badge is not announced, and
     * is hidden entirely while the rail is collapsed.
     */
    renderSidebar();

    expect(screen.getByTitle(/companies: not built yet/i)).toBeTruthy();
  });

  it("leaves built destinations alone", () => {
    renderSidebar();

    const link = screen.getByRole("link", { name: /^opportunities$/i });
    expect(link.getAttribute("aria-disabled")).toBeNull();
  });
});

/* ── One list ──────────────────────────────────────────────────────────── */

const Icon = Flame;
const list: NavSection[] = [
  { id: "home", label: "Today", icon: Icon, items: [{ label: "Today", href: "/a/dashboard", icon: Icon }] },
  {
    id: "needs",
    label: "Needs you",
    icon: Icon,
    items: [
      { label: "Needs you", href: "/a/needs-you", icon: Icon, count: 4, countTone: "attention" },
      { label: "Inbox", href: "/a/inbox", icon: Icon },
    ],
  },
  {
    id: "companies",
    label: "Companies",
    icon: Icon,
    heading: "Discover",
    items: [
      { label: "Companies", href: "/a/companies", icon: Icon },
      { label: "People", href: "/a/contacts", icon: Icon },
    ],
    quiet: [{ label: "Import a list", href: "/a/imports", icon: Icon }],
  },
  { id: "more", label: "More", icon: Icon, items: [{ label: "Demand", href: "/a/demand", icon: Icon }, { label: "Memory", href: "/a/memory", icon: Icon }] },
];
const row = (name: string | RegExp) => screen.getByRole("link", { name });

describe("the sidebar's one list", () => {
  it("leads each row to its place's first page, and says what is waiting", () => {
    render(<Sidebar sections={list} activeHref="/a/dashboard" />);
    expect(row("Companies").getAttribute("href")).toBe("/a/companies");
    expect(row(/^Needs you.*4.*waiting$/).getAttribute("href")).toBe("/a/needs-you");
  });

  it("lights the row of the place you are in, on any of its pages", () => {
    const { rerender } = render(<Sidebar sections={list} activeHref="/a/companies" />);
    expect(row("Companies").getAttribute("aria-current")).toBe("page");
    /* Another tab of it, and a page that opens from Create. */
    for (const href of ["/a/contacts", "/a/imports"]) {
      rerender(<Sidebar sections={list} activeHref={href} />);
      expect(row("Companies").getAttribute("aria-current")).toBe("true");
      expect(row("Today").getAttribute("aria-current")).toBeNull();
    }
  });

  it("does not list a place's other pages: they are tabs on the page", () => {
    render(<Sidebar sections={list} activeHref="/a/companies" />);
    expect(screen.queryByText("People")).toBeNull();
    expect(screen.queryByText("Import a list")).toBeNull();
  });

  it("opens a menu for a place that is only a list of pages", () => {
    render(<Sidebar sections={list} activeHref="/a/dashboard" menus={["more"]} />);
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menuitem", { name: "Demand" }).getAttribute("href")).toBe("/a/demand");
    expect(screen.getByRole("menuitem", { name: "Memory" })).toBeTruthy();
  });

  it("takes its rows out of reach when hidden", () => {
    render(<Sidebar sections={list} activeHref="/a/dashboard" open={false} />);
    expect(screen.getByRole("navigation", { name: "Primary", hidden: true }).hasAttribute("inert")).toBe(true);
  });
});

describe("SectionList", () => {
  it("lists the pages under their headings and marks the current one", () => {
    const settings: NavSection = {
      id: "settings",
      label: "Settings",
      icon: Icon,
      items: [
        { label: "General", href: "/a/settings", icon: Icon, group: "Workspace" },
        { label: "Team", href: "/a/team", icon: Icon, group: "Workspace" },
        { label: "Scoring", href: "/a/settings/scoring", icon: Icon, group: "Your market" },
      ],
    };
    render(<SectionList section={settings} activeHref="/a/team" />);
    expect(screen.getAllByText(/^(Workspace|Your market)$/)).toHaveLength(2);
    expect(row("Team").getAttribute("aria-current")).toBe("page");
    expect(row("General").getAttribute("aria-current")).toBeNull();
  });
});
