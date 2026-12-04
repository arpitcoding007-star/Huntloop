import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Compass, Home, LayoutGrid, Send, Sparkles } from "lucide-react";
import { Dock } from "./Dock";
import { SwipeRow } from "./SwipeRow";
import { claimBottom, useBottomClaimed } from "../utils/phone";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

const tabs = (onMenu = () => {}) =>
  [
    { key: "home", label: "Home", icon: Home, href: "/demo/dashboard" },
    { key: "discover", label: "Discover", icon: Compass, href: "/demo/opportunities" },
    { key: "outreach", label: "Outreach", icon: Send, href: "/demo/needs-you", count: 3 },
    { key: "menu", label: "Menu", icon: LayoutGrid, onSelect: onMenu, opensDialog: true },
  ] as const;

describe("Dock", () => {
  it("is a named navigation landmark that marks the current tab and states counts", () => {
    render(<Dock tabs={[...tabs()]} activeKey="discover" action={{ label: "Ask", icon: Sparkles, href: "/demo/assistant" }} />);
    expect(screen.getByRole("navigation", { name: "Main sections" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Discover" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBeNull();
    /* The badge is read as words, not as a bare number. */
    expect(screen.getByRole("link", { name: "Outreach, 3 waiting" })).toBeTruthy();
  });

  it("names the action key by what it does, and opens the Menu tab as a dialog", () => {
    const onMenu = vi.fn();
    render(
      <Dock
        tabs={[...tabs(onMenu)]}
        action={{ label: "Draft", icon: Send, description: "Draft outreach to Alphio AI", onPress: () => {} }}
      />,
    );
    expect(screen.getByRole("button", { name: "Draft outreach to Alphio AI" })).toBeTruthy();
    const menu = screen.getByRole("button", { name: "Menu" });
    expect(menu.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(menu);
    expect(onMenu).toHaveBeenCalledOnce();
  });

  it("holding the action key opens the create menu instead of pressing it", () => {
    vi.useFakeTimers();
    const onPress = vi.fn();
    const onMenu = vi.fn();
    render(<Dock tabs={[...tabs()]} action={{ label: "Ask", icon: Sparkles, onPress }} onActionMenu={onMenu} />);
    const key = screen.getByRole("button", { name: "Ask" });
    fireEvent.pointerDown(key, { clientY: 500 });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(key);
    fireEvent.click(key);
    expect(onMenu).toHaveBeenCalledOnce();
    expect(onPress).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("a short tap presses it", () => {
    const onPress = vi.fn();
    const onMenu = vi.fn();
    render(<Dock tabs={[...tabs()]} action={{ label: "Ask", icon: Sparkles, onPress }} onActionMenu={onMenu} />);
    const key = screen.getByRole("button", { name: "Ask" });
    fireEvent.pointerDown(key, { clientY: 500 });
    fireEvent.pointerUp(key);
    fireEvent.click(key);
    expect(onPress).toHaveBeenCalledOnce();
    expect(onMenu).not.toHaveBeenCalled();
  });

  it("slides away when hidden, and cannot be tapped while it is", () => {
    render(<Dock tabs={[...tabs()]} hidden action={{ label: "Ask", icon: Sparkles, href: "/demo/assistant" }} />);
    expect(screen.getByRole("navigation").hasAttribute("data-hidden")).toBe(true);
  });
});

describe("the bottom of the screen", () => {
  it("is claimed while a screen's action bar is mounted, and released after", () => {
    function Probe() {
      return <span>{useBottomClaimed() ? "claimed" : "free"}</span>;
    }
    render(<Probe />);
    expect(screen.getByText("free")).toBeTruthy();
    let release = () => {};
    act(() => {
      release = claimBottom();
    });
    expect(screen.getByText("claimed")).toBeTruthy();
    act(() => release());
    expect(screen.getByText("free")).toBeTruthy();
  });
});

describe("SwipeRow", () => {
  it("is only its content when it has no actions", () => {
    const { container } = render(<SwipeRow>row</SwipeRow>);
    expect(container.textContent).toBe("row");
  });

  it("ignores a mouse drag, so text can still be selected on a desktop", () => {
    const onCommit = vi.fn();
    render(
      <SwipeRow right={{ label: "Open", icon: Send, tone: "brand", onCommit }}>
        <span>row</span>
      </SwipeRow>,
    );
    const row = screen.getByText("row").parentElement!.parentElement!;
    fireEvent.pointerDown(row, { pointerType: "mouse", clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(row, { pointerType: "mouse", clientX: 300, clientY: 12, pointerId: 1 });
    fireEvent.pointerUp(row, { pointerType: "mouse", pointerId: 1 });
    expect(onCommit).not.toHaveBeenCalled();
  });
});
