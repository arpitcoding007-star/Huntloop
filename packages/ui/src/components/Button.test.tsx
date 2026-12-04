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

describe("the done moment", () => {
  it("buds the note out of the button only while done, hidden from the accessible name", () => {
    const { getByRole, rerender, container } = render(<Button doneNote="acme.app/i/abc">Copy</Button>);
    expect(container.querySelector(".hl-bud")).toBeNull();
    rerender(
      <Button done doneNote="acme.app/i/abc">
        Copied
      </Button>,
    );
    const bud = container.querySelector(".hl-bud");
    expect(bud?.textContent).toBe("acme.app/i/abc");
    expect(bud?.getAttribute("aria-hidden")).toBe("true");
    expect(getByRole("button", { name: "Copied" })).toBeTruthy();
  });
});
