import { useLayoutEffect, useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Menu } from "./Menu";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const items = [{ label: "Everyone", onSelect: () => undefined }];

describe("Menu", () => {
  it("is on the screen when pressed before it knows where to render", () => {
    /* A press in the instant a page wakes up: after the button is live, before
       the menu's own first effect. */
    function Early() {
      const box = useRef<HTMLDivElement>(null);
      useLayoutEffect(() => box.current?.querySelector("button")?.click(), []);
      return (
        <div ref={box}>
          <Menu label="Show" items={items} trigger={(props) => <button {...props}>Show</button>} />
        </div>
      );
    }
    render(<Early />);
    const menu = screen.getByRole("menu", { name: "Show" });
    expect(parseFloat(menu.style.top)).toBeGreaterThanOrEqual(0);
    expect(document.activeElement).toBe(menu);
  });

  it("stays open through a scroll that leaves its button where it was, and closes when the button moves", () => {
    render(<Menu label="Show" items={items} trigger={(props) => <button {...props}>Show</button>} />);
    const button = screen.getByRole("button", { name: "Show" });
    fireEvent.click(button);
    fireEvent.scroll(window);
    expect(screen.getByRole("menu")).toBeTruthy();
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue({ top: 200, left: 0, bottom: 240, right: 40, width: 40, height: 40, x: 0, y: 200, toJSON: () => ({}) });
    fireEvent.scroll(window);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
