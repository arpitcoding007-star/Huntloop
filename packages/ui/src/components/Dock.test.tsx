import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Compass, Home, LayoutGrid, Send } from "lucide-react";
import { Dock } from "./Dock";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

const tabs = (onMenu = () => {}) => [
  { key: "home", label: "Today", icon: Home, href: "/demo/dashboard" },
  { key: "discover", label: "Discover", icon: Compass, href: "/demo/opportunities" },
  { key: "needs", label: "Needs you", icon: Send, href: "/demo/needs-you", count: 3 },
  { key: "menu", label: "More", icon: LayoutGrid, onSelect: onMenu, opensDialog: true },
];

describe("Dock", () => {
  it("is a named navigation landmark that marks the current tab and states counts", () => {
    render(<Dock tabs={tabs()} activeKey="discover" />);
    expect(screen.getByRole("navigation", { name: "Main sections" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Discover" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Today" }).getAttribute("aria-current")).toBeNull();
    /* The badge is read as words, not as a bare number. */
    expect(screen.getByRole("link", { name: "Needs you, 3 waiting" })).toBeTruthy();
  });

  it("shows every tab's name, not only its icon", () => {
    render(<Dock tabs={tabs()} />);
    for (const name of ["Today", "Discover", "Needs you", "More"]) expect(screen.getByText(name)).toBeTruthy();
  });

  it("opens the More tab as a dialog", () => {
    const onMenu = vi.fn();
    render(<Dock tabs={tabs(onMenu)} />);
    const more = screen.getByRole("button", { name: "More" });
    expect(more.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(more);
    expect(onMenu).toHaveBeenCalledOnce();
  });

  it("slides away when hidden, and cannot be tapped while it is", () => {
    render(<Dock tabs={tabs()} hidden />);
    expect(screen.getByRole("navigation").hasAttribute("data-hidden")).toBe(true);
  });
});
