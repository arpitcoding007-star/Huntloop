import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Tooltip } from "./Tooltip";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

describe("Tooltip", () => {
  it("shows the name and shortcut after hovering a moment, and hides on leaving", () => {
    vi.useFakeTimers();
    render(
      <Tooltip label="Create" shortcut="C">
        <button type="button" aria-label="Create">+</button>
      </Tooltip>,
    );
    const wrap = screen.getByRole("button").parentElement!;
    fireEvent.pointerEnter(wrap, { pointerType: "mouse" });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    act(() => vi.advanceTimersByTime(450));
    const tip = screen.getByRole("tooltip", { hidden: true });
    expect(tip.textContent).toBe("CreateC");
    fireEvent.pointerLeave(wrap);
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    vi.useRealTimers();
  });

  it("is dismissed with Escape, and never read twice", () => {
    vi.useFakeTimers();
    render(
      <Tooltip label="More">
        <button type="button" aria-label="More">⋯</button>
      </Tooltip>,
    );
    fireEvent.pointerEnter(screen.getByRole("button").parentElement!, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(450));
    expect(screen.getByRole("tooltip", { hidden: true }).getAttribute("aria-hidden")).toBe("true");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    vi.useRealTimers();
  });
});
