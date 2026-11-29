import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Tabs } from "./Tabs";
import { List, ListRow } from "./ListRow";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

const items = [
  { key: "a", label: "Source" },
  { key: "b", label: "Segment" },
  { key: "c", label: "Owner" },
] as const;

describe("Tabs", () => {
  it("is one tab stop, and the arrows move and select, wrapping at the ends", () => {
    const onChange = vi.fn();
    render(<Tabs label="Split by" items={items} value="a" onChange={onChange} />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    fireEvent.keyDown(tabs[0]!, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("c");
    fireEvent.keyDown(tabs[0]!, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("b");
    fireEvent.keyDown(tabs[0]!, { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith("c");
  });
});

describe("ListRow", () => {
  it("puts the title, its meta and the trailing actions in one row", () => {
    render(
      <List label="Proposed">
        <ListRow title="Acme" meta={<span>acme.com</span>} trailing={<button type="button">Accept</button>} />
      </List>,
    );
    const row = screen.getByRole("listitem");
    expect(row.textContent).toBe("Acmeacme.comAccept");
    expect(screen.getByRole("list", { name: "Proposed" })).toBeTruthy();
  });
});
