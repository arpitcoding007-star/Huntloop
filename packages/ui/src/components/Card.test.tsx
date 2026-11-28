import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Card, CardBody, CardHeader } from "./Card";

afterEach(cleanup);

const card = (container: HTMLElement) => container.querySelector('[data-slot="card"]')!;

describe("Card", () => {
  it("pads itself when it holds its own markup", () => {
    const { container } = render(
      <Card>
        <p>Plain content</p>
      </Card>,
    );
    expect(card(container).className).toContain("p-card");
    expect(card(container).hasAttribute("data-pad")).toBe(true);
  });

  it("does not pad itself when built from its parts, which carry the inset", () => {
    const { container } = render(
      <Card>
        <CardHeader title="Organisation" />
        <CardBody>Fields</CardBody>
      </Card>,
    );
    expect(card(container).className).not.toMatch(/(^|\s)p-card(\s|$)/);
    expect(card(container).hasAttribute("data-pad")).toBe(false);
  });

  it("stays padded when a header is mixed with its own markup, so the two line up", () => {
    const { container } = render(
      <Card>
        <CardHeader title="Messages" />
        <div>Raw list</div>
      </Card>,
    );
    expect(card(container).hasAttribute("data-pad")).toBe(true);
    // The header drops its own inset inside a padded card.
    expect(container.querySelector('[data-slot="card-header"]')!.className).toContain(
      "[[data-pad]>&]:p-0",
    );
  });

  it("leaves a caller's own padding alone", () => {
    const { container } = render(
      <Card className="p-3">
        <p>Compact</p>
      </Card>,
    );
    expect(card(container).className).not.toContain("p-card");
    expect(card(container).className).toContain("p-3");
  });

  it("adds no padding when flush", () => {
    const { container } = render(
      <Card flush>
        <p>Table</p>
      </Card>,
    );
    expect(card(container).className).not.toMatch(/(^|\s)p-card(\s|$)/);
  });
});
