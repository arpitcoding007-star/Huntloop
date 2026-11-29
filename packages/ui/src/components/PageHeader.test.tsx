import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PageHeader, PageToolbar } from "./PageHeader";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

describe("PageHeader", () => {
  it("is the page's one h1, with its description and actions", () => {
    render(<PageHeader title="Memory" description="What Huntloop concluded" actions={<button type="button">Add</button>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Memory" })).toBeTruthy();
    expect(screen.getByText("What Huntloop concluded")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add" })).toBeTruthy();
  });

  it("puts badges beside the title, and leaves out what it is not given", () => {
    const { container } = render(<PageHeader title="Acme" badges={<span>Hot</span>} />);
    expect(screen.getByText("Hot").parentElement?.querySelector("h1")?.textContent).toBe("Acme");
    expect(container.querySelector("p")).toBeNull();
  });
});

describe("PageToolbar", () => {
  it("is sticky, and unstuck until the page scrolls under it", () => {
    const { container } = render(<PageToolbar leading={<span>tabs</span>} trailing={<span>3 of 12</span>} />);
    const bar = container.querySelector(".sticky") as HTMLElement;
    expect(bar).toBeTruthy();
    expect(bar.dataset.stuck).toBeUndefined();
    expect(bar.textContent).toBe("tabs3 of 12");
  });
});
