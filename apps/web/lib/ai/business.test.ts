import { describe, expect, it } from "vitest";
import type { MappedBusiness } from "@huntloop/ai";
import { emptyBusiness, productsFromMap, type Business } from "@huntloop/db/business";
import { plainColumns, withDescribed, withMap } from "./business";
import { productsAsked } from "./workspace-context";

const map: MappedBusiness = {
  overview: { summary: "Acme keeps keys safe.", sells: "Safe key storage for banks.", customers: "Banks", problem: "Keys get stolen.", revenue: null, together: null },
  products: [
    { name: "Acme Vault", kind: "product", category: "Keys", oneLine: "Keeps keys.", pages: ["https://acme.co/vault"] },
    { name: "Acme Relay", kind: "product", category: "Payments", oneLine: "Moves money.", pages: [] },
  ],
};
const details = { about: "It splits a key.", problem: null, customers: null, features: [], useCases: [], price: null, availability: null, goodToKnow: [] };

describe("the product's own words after a plain reading", () => {
  const research = { findings: [{ field: "sells", kind: "fact", value: "The site describes itself as custody." }, { field: "problem", kind: "inference", value: "Theft." }] };

  it("replaces the first reading's sentences with the plain ones", () => {
    expect(plainColumns({ description: "The site describes itself as custody.", valueProps: ["Theft."], research }, map)).toEqual({
      description: "Safe key storage for banks.",
      value_props: ["Keys get stolen."],
    });
  });

  it("never touches words a person wrote", () => {
    expect(plainColumns({ description: "We guard keys.", valueProps: ["Theft.", "Audits"], research }, map)).toEqual({});
  });
});

describe("filling in the list", () => {
  const listed = withMap({ ...emptyBusiness(), leaseUntil: "2026-12-28T10:00:00Z", tries: 1 }, map, new Date("2026-12-28T09:59:00Z"));

  it("keeps the list, frees the reading and dates it", () => {
    expect(listed).toMatchObject({ leaseUntil: null, readAt: "2026-12-28T09:59:00.000Z", products: [{ id: "acmevault" }, { id: "acmerelay" }] });
  });

  it("counts a try for a product nothing was found about, and leaves the untried alone", () => {
    const next = withDescribed(listed, [{ name: "Acme Vault", oneLine: "Keeps a bank's keys.", details }], new Set(["acmevault"]));
    expect(next.products.map((p) => [p.oneLine, p.tries, Boolean(p.details)])).toEqual([["Keeps a bank's keys.", 1, true], ["Moves money.", 0, false]]);
  });

  it("does not write over a correction made while it was reading", () => {
    const corrected: Business = { ...listed, products: listed.products.map((p) => ({ ...p, edited: true, oneLine: "Mine." })) };
    expect(withDescribed(corrected, [{ name: "Acme Vault", oneLine: "Theirs.", details }], new Set(["acmevault"])).products[0]!.oneLine).toBe("Mine.");
  });
});

describe("which products a question is about", () => {
  const products = productsFromMap(map.products);
  const names = (q: string) => productsAsked(products, q).map((p) => p.name);

  it("the ones it names, however they are written", () => expect(names("How much is acme-vault?")).toEqual(["Acme Vault"]));
  it("all of them when it asks what is on offer", () => expect(names("What products do we have?")).toHaveLength(2));
  it("none when it is about something else", () => expect(names("Which deal should I call today?")).toEqual([]));
});
