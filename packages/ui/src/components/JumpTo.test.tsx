import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Flame } from "lucide-react";
import { JumpTo, parseQuery, rank, type JumpToItem } from "./JumpTo";
import { Sidebar } from "./Sidebar";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

/* jsdom has no <dialog> behaviour. The palette only needs the element to
   report itself open, which is all these two stubs do. */
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});

const items: JumpToItem[] = [
  { label: "Command Center", href: "/acme/dashboard" },
  { label: "Intelligence", href: "/acme/intelligence", group: "Learn" },
  { label: "Inbox", href: "/acme/inbox", group: "Engage" },
  { label: "Outreach", href: "/acme/outreach", group: "Engage" },
  { label: "What we've learned", href: "/acme/learn", group: "Learn" },
];

describe("rank", () => {
  it("returns everything, in nav order, for an empty query", () => {
    expect(rank(items, "  ")).toEqual(items);
  });

  it("puts a label that starts with the query first", () => {
    // "in" — Inbox and Intelligence both start with it; Inbox is not
    // promoted over Intelligence, because within a tier the nav order holds.
    expect(rank(items, "in").map((i) => i.label)).toEqual(["Intelligence", "Inbox"]);
  });

  it("ranks a later word's start above a group match", () => {
    // "lea" starts a word in "What we've learned", and is also the start of
    // the group "Learn" — so Intelligence follows, one tier down.
    expect(rank(items, "lea").map((i) => i.label)).toEqual(["What we've learned", "Intelligence"]);
  });

  it("falls back to the group, so a group name lists the whole group", () => {
    expect(rank(items, "engage").map((i) => i.label)).toEqual(["Inbox", "Outreach"]);
  });
});

describe("records", () => {
  it("lists what the search finds, after the pages, and opens it", async () => {
    const onNavigate = vi.fn();
    const onSearch = vi.fn(async () => [{ label: "Inbox Ltd", href: "/acme/companies/1", group: "Company" }]);
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={onNavigate} onSearch={onSearch} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "inbox" } });
    const hit = await screen.findByRole("option", { name: /Inbox Ltd/ });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Inbox"), expect.stringContaining("Inbox Ltd")]);
    fireEvent.click(hit);
    expect(onNavigate).toHaveBeenCalledWith("/acme/companies/1");
  });

  it("says when records could not be searched", async () => {
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={() => {}} onSearch={async () => { throw new Error("down"); }} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zzzz" } });
    expect(await screen.findByText(/Record search is unavailable. Pages and commands still work./)).toBeTruthy();
  });

  it("does not search for one character", async () => {
    const onSearch = vi.fn(async () => []);
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={() => {}} onSearch={onSearch} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "i" } });
    await new Promise((r) => setTimeout(r, 300));
    expect(onSearch).not.toHaveBeenCalled();
  });
});

describe("the palette", () => {
  it("jumps to the highlighted page on Enter, and moves with the arrows", () => {
    const onNavigate = vi.fn();
    const onClose = vi.fn();
    render(<JumpTo open onClose={onClose} items={items} onNavigate={onNavigate} />);

    const input = screen.getByRole("combobox", { name: /search pages/i });
    fireEvent.change(input, { target: { value: "engage" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onClose).toHaveBeenCalled();
    expect(onNavigate).toHaveBeenCalledWith("/acme/outreach");
  });

  it("says so when nothing matches, rather than showing an empty list", () => {
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={() => {}} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zzz" } });
    expect(screen.getByRole("status").textContent).toMatch(/no page matches/i);
  });
});

describe("a fresh palette", () => {
  /* The parent never commits `open={false}`: what happens when React folds
     an Escape and a quick ⌘K into one update. The query must clear anyway. */
  it("clears the query when it asks to close, even if it is never shown closed", () => {
    const onClose = vi.fn();
    render(<JumpTo open onClose={onClose} items={items} onNavigate={() => {}} />);
    const input = screen.getByRole("combobox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "intel" } });
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalled();
    expect(input.value).toBe("");
    expect(screen.getAllByRole("option")).toHaveLength(items.length);
  });

  it("clears it after a jump too", () => {
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={() => {}} />);
    const input = screen.getByRole("combobox") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "inbox" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input.value).toBe("");
  });
});

describe("actions (UX-15)", () => {
  const onActions = (q: string): JumpToItem[] =>
    q ? [{ label: `Analyze ${q}`, href: `/acme/analyze?url=${q}`, group: "Action" }] : [];

  it("lists verbs after the matching pages, so a page name plus Enter still opens the page", () => {
    const onNavigate = vi.fn();
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={onNavigate} onActions={onActions} />);

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "inbox" } });
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options[0]).toContain("Inbox");
    expect(options[1]).toContain("Analyze inbox");

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    expect(onNavigate).toHaveBeenCalledWith("/acme/inbox");
  });

  it("shows only the pages for an empty query", () => {
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={() => {}} onActions={onActions} />);
    expect(screen.getAllByRole("option")).toHaveLength(items.length);
  });

  it("an action is first, and Enter runs it, when no page matches", () => {
    const onNavigate = vi.fn();
    render(<JumpTo open onClose={() => {}} items={items} onNavigate={onNavigate} onActions={onActions} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zzz" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Analyze zzz")]);
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
    expect(onNavigate).toHaveBeenCalledWith("/acme/analyze?url=zzz");
  });
});

describe("the sidebar's ⌘K palette", () => {
  const sections = [
    {
      id: "hunt",
      label: "Hunt",
      icon: Flame,
      items: [
        { label: "Opportunities", href: "/acme/opportunities", icon: Flame },
        { label: "Companies", href: "/acme/companies", icon: Flame, unbuilt: true },
      ],
    },
  ];

  it("binds nothing without a palette to open — the NAV-03 rule", () => {
    render(<Sidebar sections={sections} activeHref="" />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("option")).toBeNull();
  });

  it("opens on ⌘K / Ctrl+K and offers only built destinations", () => {
    render(<Sidebar sections={sections} activeHref="" jumpTo={{ onNavigate: () => {} }} />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options.some((t) => t?.includes("Opportunities"))).toBe(true);
    expect(options.some((t) => t?.includes("Companies"))).toBe(false);
  });
});

describe("suggestions and the question row (PLAN.md §5.4)", () => {
  const pages = [
    { label: "Inbox", href: "/acme/inbox", group: "Engage" },
    { label: "Opportunities", href: "/acme/opportunities", group: "Hunt" },
  ];

  it("offers Continue, Recent and Go to before anything is typed, each under its heading", () => {
    render(
      <JumpTo
        open
        onClose={() => {}}
        items={pages}
        onNavigate={() => {}}
        suggestions={[
          { label: "Continue", items: [{ label: "Reply from Alphio AI", href: "/acme/inbox?t=1" }] },
          { label: "Recent", items: [{ label: "Inbox", href: "/acme/inbox" }] },
          { label: "Create", items: [] },
        ]}
      />,
    );
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options[0]).toContain("Reply from Alphio AI");
    expect(options[1]).toContain("Inbox");
    /* Inbox is in Recent, so Go to does not repeat it. */
    expect(options.filter((o) => o?.includes("Inbox"))).toHaveLength(1);
    expect(screen.getByText("Continue")).toBeTruthy();
    expect(screen.queryByText("Create")).toBeNull();
    expect(screen.getByText("Go to")).toBeTruthy();
  });

  it("puts the question last once something is typed, and only when the app offers it", () => {
    const onAsk = (q: string) => (q.endsWith("?") ? { label: `Ask Huntloop: “${q}”`, href: "/acme/assistant?q=x" } : null);
    render(<JumpTo open onClose={() => {}} items={pages} onNavigate={() => {}} onAsk={onAsk} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "who replied this week?" } });
    const options = screen.getAllByRole("option");
    expect(options[options.length - 1]!.textContent).toContain("Ask Huntloop");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "inbox" } });
    expect(screen.queryByText(/Ask Huntloop/)).toBeNull();
  });
});

describe("prefixes, scopes and page commands (PLAN.md §5.4)", () => {
  it("reads > as commands, # as companies and @ as people", () => {
    expect(parseQuery("> hot")).toEqual({ scope: "commands", kind: null, q: "hot" });
    expect(parseQuery("#acme")).toEqual({ scope: "records", kind: "company", q: "acme" });
    expect(parseQuery("@dana")).toEqual({ scope: "records", kind: "person", q: "dana" });
    expect(parseQuery("inbox")).toEqual({ scope: null, kind: null, q: "inbox" });
  });

  const pages = [{ label: "Inbox", href: "/acme/inbox", group: "Engage" }];
  const commands = [{ label: "Set next step", href: "#focus:next-step", group: "On this page" }];

  it("offers this page's commands before anything is typed, and only commands after >", () => {
    render(<JumpTo open onClose={() => {}} items={pages} onNavigate={() => {}} commands={commands} />);
    expect(screen.getAllByText("On this page").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "> " } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Set next step")]);
  });

  it("changes scope with Tab", () => {
    render(<JumpTo open onClose={() => {}} items={pages} onNavigate={() => {}} commands={commands} />);
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "e" } });
    fireEvent.keyDown(box, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Pages" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([expect.stringContaining("Inbox")]);
  });
});
