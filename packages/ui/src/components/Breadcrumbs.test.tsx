import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Breadcrumbs, middleTruncate } from "./Breadcrumbs";

/** Explicit cleanup, because `globals: false`. See the note in DataTable.test.tsx. */
afterEach(cleanup);

describe("Breadcrumbs", () => {
  it("names the section and links the pages above, with the page itself marked current", () => {
    render(
      <Breadcrumbs
        section="Hunt"
        ancestors={[{ label: "Opportunities", href: "/acme/opportunities" }]}
        current="Opportunity"
        pageKey="/acme/opportunities/x"
      />,
    );
    const nav = screen.getByRole("navigation", { name: "Location" });
    expect(nav.textContent).toContain("Hunt");
    const links = screen.getAllByRole("link", { name: /Opportunities/ });
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/acme/opportunities", "/acme/opportunities"]);
    /* Out of sight, and taking no room, until the h1 scrolls away; always in the accessibility tree. */
    const current = nav.querySelector('[aria-current="page"]')!;
    expect(current.textContent).toContain("Opportunity");
    expect(current.className).toContain("sr-only");
  });

  it("takes a record's name from the page's h1", async () => {
    render(
      <>
        <main id="main">
          <h1>Northwind Traders</h1>
        </main>
        <Breadcrumbs section="Hunt" ancestors={[]} current="Opportunity" pageKey="/a" />
      </>,
    );
    expect((await screen.findByText("Northwind Traders", { selector: "li span" })).textContent).toBe("Northwind Traders");
  });

  it("offers no parent link on a top-level page", () => {
    render(<Breadcrumbs section="Hunt" ancestors={[]} current="Opportunities" pageKey="/a" />);
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("middleTruncate", () => {
  it("keeps both ends of a long name", () => {
    expect(middleTruncate("short", 32)).toBe("short");
    const out = middleTruncate("Northwind Traders International Holdings Group", 32);
    expect(out).toHaveLength(32);
    expect(out.startsWith("Northwind")).toBe(true);
    expect(out.endsWith("Group")).toBe(true);
  });
});
