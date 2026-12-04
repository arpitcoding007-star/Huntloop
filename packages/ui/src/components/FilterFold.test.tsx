import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FilterFold } from "./FilterFold";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

describe("FilterFold", () => {
  it("says how many filters are set, and opens them on a phone", () => {
    render(
      <FilterFold active={2}>
        <span>chips</span>
      </FilterFold>,
    );
    const button = screen.getByRole("button", { name: "Filters (2)" });
    const panel = screen.getByText("chips").parentElement!;
    expect(panel.className).toContain("@max-3xl:hidden");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(panel.className).not.toContain("@max-3xl:hidden");
  });
});
