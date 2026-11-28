import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SegmentedNav } from "./SegmentedNav";

afterEach(cleanup);

describe("SegmentedNav", () => {
  const items = [
    { href: "?period=7", label: "Last 7 days" },
    { href: "?period=30", label: "Last 30 days", current: true },
    { href: "?period=90", label: "Last 90 days" },
  ];

  it("is a named navigation landmark of links", () => {
    render(<SegmentedNav label="Period" items={items} />);
    const nav = screen.getByRole("navigation", { name: "Period" });
    expect(nav.querySelectorAll("a")).toHaveLength(3);
  });

  it("marks exactly the current view", () => {
    render(<SegmentedNav label="Period" items={items} />);
    const current = screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current") === "page");
    expect(current.map((a) => a.textContent)).toEqual(["Last 30 days"]);
  });

  it("scrolls inside its own frame instead of wrapping", () => {
    render(<SegmentedNav label="Period" items={items} />);
    const nav = screen.getByRole("navigation", { name: "Period" });
    expect(nav.className).toContain("overflow-x-auto");
    expect(nav.className).toContain("min-w-0");
    expect(nav.className).not.toContain("flex-wrap");
  });
});
