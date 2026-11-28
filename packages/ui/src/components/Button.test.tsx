import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Button } from "./Button";

afterEach(cleanup);

const tokens = (className: string) => className.split(/\s+/);

describe("small controls on touch", () => {
  it("draws 28px for a mouse and 32px for a finger", () => {
    const { getByRole } = render(<Button size="sm">Reply</Button>);
    const cls = tokens(getByRole("button").className);
    expect(cls).toContain("h-7");
    expect(cls).toContain("pointer-coarse:h-8");
  });

  it("keeps an icon-only small button square on touch", () => {
    const { getByRole } = render(<Button size="sm" icon={() => null} aria-label="Snooze" />);
    const cls = tokens(getByRole("button").className);
    expect(cls).toEqual(expect.arrayContaining(["w-7", "px-0", "pointer-coarse:w-8", "pointer-coarse:px-0"]));
  });
});
