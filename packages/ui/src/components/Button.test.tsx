import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Button } from "./Button";

afterEach(cleanup);

const tokens = (className: string) => className.split(/\s+/);

describe("small controls on touch", () => {
  it("draws small for a mouse and 40px on a phone, with a 44px hit area", () => {
    const { getByRole } = render(<Button size="sm">Reply</Button>);
    const button = getByRole("button");
    const cls = tokens(button.className);
    expect(cls).toContain("h-(--hl-control-height-sm)");
    expect(cls).toContain("pointer-coarse:max-lg:h-10");
    /* tokens.css grows the hit area from this attribute. */
    expect(button.hasAttribute("data-hl-button")).toBe(true);
  });

  it("keeps an icon-only small button square on touch", () => {
    const { getByRole } = render(<Button size="sm" icon={() => null} aria-label="Snooze" />);
    const cls = tokens(getByRole("button").className);
    expect(cls).toEqual(expect.arrayContaining(["w-(--hl-control-height-sm)", "px-0", "pointer-coarse:max-lg:w-10"]));
  });
});

describe("the two looks", () => {
  it("draws the app's flat blue primary with no border or shadow", () => {
    const { getByRole } = render(<Button variant="primary">Reply</Button>);
    const cls = tokens(getByRole("button").className);
    expect(cls).toContain("bg-(--hl-btn-primary)");
    expect(cls.some((c) => c.startsWith("shadow-") || c === "border")).toBe(false);
  });

  it("keeps the marketing site's buttons as they were", () => {
    const { getByRole } = render(
      <Button look="site" variant="primary" size="lg">
        Start free
      </Button>,
    );
    const button = getByRole("button");
    expect(tokens(button.className)).toEqual(expect.arrayContaining(["bg-action", "shadow-action", "h-12"]));
    expect(button.hasAttribute("data-hl-button")).toBe(false);
  });
});

describe("states", () => {
  it("wears the blue tint when a toggle is on", () => {
    const { getByRole } = render(
      <Button variant="ghost" aria-pressed>
        Starred
      </Button>,
    );
    expect(tokens(getByRole("button").className)).toContain("aria-pressed:bg-(--hl-btn-tint)");
  });

  it("spins while loading, keeps its name, says it is busy and ignores clicks", () => {
    let clicks = 0;
    const { getByRole, container } = render(
      <Button loading onClick={() => clicks++}>
        Save
      </Button>,
    );
    const button = getByRole("button", { name: "Save" });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelector(".animate-spin")).not.toBeNull();
    button.click();
    expect(clicks).toBe(0);
    /* jsdom applies no CSS, so check the structure: the label hidden to keep
       the width (visibility: hidden drops it from the accessibility tree) is
       aria-hidden, and a screen-reader copy carries the name. */
    const hidden = container.querySelector(".invisible");
    expect(hidden?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".sr-only")?.textContent).toBe("Save");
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
