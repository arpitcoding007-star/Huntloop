import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TopBar, TopBarSearch, type TopBarSide } from "./TopBar";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

const startBlock = (container: HTMLElement) =>
  container.querySelector("header > div[data-side]") as HTMLElement;

describe("TopBar", () => {
  it("renders each slot, and the hamburger only when there is a drawer to open", () => {
    const { container, rerender } = render(
      <TopBar
        start={<span>workspace</span>}
        location={<span>trail</span>}
        command={<span>command</span>}
        end={<span>account</span>}
      />,
    );
    for (const text of ["workspace", "trail", "command", "account"]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.queryByRole("button", { name: "Open navigation" })).toBeNull();

    const onMenuClick = vi.fn();
    rerender(<TopBar start={<span>workspace</span>} onMenuClick={onMenuClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(onMenuClick).toHaveBeenCalledOnce();
    expect(container.querySelector("header")).toBeTruthy();
  });

  it("sizes its left block to the sidebar with the panel showing, otherwise to its own content", () => {
    const classes = (side: TopBarSide) => {
      const { container, unmount } = render(<TopBar side={side} start={<span>w</span>} />);
      const cls = startBlock(container).className;
      unmount();
      return cls;
    };
    /* 8px short of the sidebar: the floating bar starts 8px in. */
    expect(classes("panel")).toContain("lg:w-[calc(var(--hl-sidebar-rail)_+_var(--hl-sidebar-panel)_-_0.5rem)]");
    /* No divider lines in the bar. */
    expect(classes("panel")).not.toContain("lg:border-r");
    /* Panel hidden: the rail's 60px cut the workspace and project off, so
       the block takes its content's width, like Home. */
    expect(classes("rail")).not.toMatch(/lg:w-|lg:border-r/);
    /* Home has no panel: no fixed width, and no border pretending to continue one. */
    expect(classes("auto")).not.toMatch(/lg:w-|lg:border-r/);
  });

  it("is as tall as the shell token says, at every width", () => {
    const { container } = render(<TopBar />);
    expect(container.querySelector("header")!.className).toContain("h-(--hl-topbar-h)");
  });
});

describe("TopBarSearch", () => {
  it("opens the palette, and says it is a dialog bound to ⌘K and Ctrl K", () => {
    const onClick = vi.fn();
    render(<TopBarSearch onClick={onClick} shortcut="⌘K" />);
    const button = screen.getByRole("button", { name: "Search or jump to" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Meta+K Control+K");
    expect(screen.getByText("⌘K")).toBeTruthy();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
