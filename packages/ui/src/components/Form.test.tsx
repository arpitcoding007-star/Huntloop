import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { controlClass, Input, Select } from "./Form";

afterEach(cleanup);

const tokens = (className: string) => className.split(/\s+/);

describe("form control sizing", () => {
  it("drops a default the caller overrides, and keeps the rest", () => {
    const out = tokens(controlClass("mt-1.5 h-10 w-full px-3 text-body border", "mt-0 h-8 w-[150px]"));
    expect(out).toEqual(expect.arrayContaining(["mt-0", "h-8", "w-[150px]", "px-3", "text-body", "border"]));
    expect(out).not.toContain("h-10");
    expect(out).not.toContain("mt-1.5");
    expect(out).not.toContain("w-full");
  });

  it("does not treat a responsive or state variant as an override", () => {
    const out = tokens(controlClass("h-10", "sm:h-8"));
    expect(out).toContain("h-10");
    expect(out).toContain("sm:h-8");
  });

  it("treats a type-scale token as a font size", () => {
    const out = tokens(controlClass("text-body", "text-ui"));
    expect(out).toContain("text-ui");
    expect(out).not.toContain("text-body");
  });

  it("does not mistake a text colour for a font size", () => {
    const out = tokens(controlClass("text-body", "text-fg-muted"));
    expect(out).toContain("text-body");
  });

  it("renders a compact select at the size it asks for", () => {
    const { container } = render(
      <Select className="mt-0 h-8" aria-label="Status">
        <option>open</option>
      </Select>,
    );
    const cls = tokens(container.querySelector("select")!.className);
    expect(cls).toContain("h-8");
    expect(cls).not.toContain("h-10");
    expect(cls).not.toContain("mt-1.5");
  });

  it("keeps the default height when nothing overrides it", () => {
    const { container } = render(<Input aria-label="Name" />);
    expect(tokens(container.querySelector("input")!.className)).toContain("h-10");
  });
});
