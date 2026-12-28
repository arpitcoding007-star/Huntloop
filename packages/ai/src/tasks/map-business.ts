/**
 * `map_business` and `describe_products` — understand the customer's own
 * business from its website, and say it back in words anybody can follow.
 *
 * `research_company` answers five questions about any company. That is what
 * the engine needs to judge a prospect, and it is not enough to understand a
 * business: its answers are one sentence each, and it never lists what is for
 * sale. These two tasks do that job, for the customer's own site only.
 *
 *   map_business        The company as a whole, and every product and service.
 *   describe_products   A few products in full, from their own pages.
 *
 * Two tasks because the second is many answers: a company with fifteen
 * products does not fit in one call inside a serverless function.
 *
 * ── Rewriting is the point, inventing is not ─────────────────────────────
 *
 * The output is an explanation, so it cannot be checked word for word. What
 * can be checked is, in code, after every answer:
 *
 *   · a product's name must appear in what was read;
 *   · a number in any sentence must appear in what was read, or the sentence
 *     is dropped;
 *   · a price must quote the page, or there is no price;
 *   · a link must be a page of the site that was read or linked.
 */
import { normalizeForMatch, onAllowedDomain, pageKey, type ReadTrail } from "../grounding.ts";
import { definePrompt } from "../prompt.ts";
import type { LLMTask } from "../task.ts";
import { UNTRUSTED_CONTENT_RULE, wrapUntrusted } from "../untrusted.ts";
import { normalizeUrl } from "../url.ts";
import type { ResearchPage } from "./research-company.ts";

export const MAX_MAPPED_PRODUCTS = 24;
export const MAX_PRODUCTS_PER_CALL = 4;
const HOME_CHARS = 16_000;
const PAGE_CHARS = 5_000;
const DETAIL_PAGE_CHARS = 14_000;
const MAX_LINKS = 120;

export interface SiteLink {
  url: string;
  /** The words on the link. */
  text: string;
}

export interface MapBusinessInput {
  companyName: string;
  url: string;
  /** Pages of the site, the homepage first. Empty: the model reads the site itself. */
  pages: ResearchPage[];
  /** Links on those pages, so a product whose page was not read is still found. */
  links: SiteLink[];
}

export interface MappedBusiness {
  overview: {
    summary: string;
    sells: string | null;
    customers: string | null;
    problem: string | null;
    revenue: string | null;
    together: string | null;
  };
  products: {
    name: string;
    kind: "product" | "service";
    category: string;
    /** Empty when the site names it and never says what it does. */
    oneLine: string;
    pages: string[];
  }[];
}

export interface DescribeProductsInput {
  companyName: string;
  url: string;
  /** What the company does, from `map_business`. */
  summary: string;
  products: { name: string; oneLine: string; pages: string[] }[];
  pages: ResearchPage[];
}

export interface DescribedProduct {
  name: string;
  oneLine: string;
  details: {
    about: string;
    problem: string | null;
    customers: string | null;
    features: { name: string; meaning: string }[];
    useCases: string[];
    price: { text: string; quote: string } | null;
    availability: string | null;
    goodToKnow: string[];
  };
}

/** How both tasks write. One copy, so the list and the details read as one voice. */
const PLAIN_WORDS = `
## How to write

Work out what the business really does, then explain it to a curious
14-year-old who has never heard of it. They are clever, but they do not know
the industry.

- Explain, do not repeat. Put the site's meaning in your own everyday words.
  If a sentence could be pasted back onto the site as marketing, rewrite it.
- Short sentences, one idea each. Say what a thing does before how it does it.
- Replace jargon with what it means. "Works with every EVM chain" becomes
  "works with Ethereum and the networks built like it". "MEV protection"
  becomes "stops bots from jumping ahead of your trade". "10 bps" becomes
  "0.10%" only if the pages write it that way; otherwise "10 bps (hundredths
  of a percent)".
- When a technical word has to stay because buyers search for it, explain it
  right there in a few words: "custody (keeping someone's assets safe for
  them)". That holds in every field, since each may be read alone. In oneLine
  and in summary use no technical word at all.
- Names of standards, algorithms and patents belong in goodToKnow, with what
  they mean for the buyer.
- Make it concrete. "Checks who a customer is before they can move money"
  beats "compliance enablement layer".
- Connect things. Say who uses it, when, and what changes for them.
- Write about the company by name or as "it". Never mention the website, the
  pages or what they do or do not state: no "the site says", "describes itself
  as", "not stated". What is not known is left out.
- Leave out praise ("leading", "revolutionary", "best"). When a claim matters
  and only the company vouches for it, say so once: "Acme says its own tests
  showed this".
- Copy every number exactly as the pages write it, in digits. Never work out,
  round or convert one.
- Simple is not vague. Keep the real names, numbers, limits and conditions.
- No long dashes.
- Before you answer, reread each sentence as that 14-year-old. If they would
  ask "what does that mean?", rewrite it.

Good: "Northwind Pay lets a shop take card payments on a phone. The money
arrives in the shop's bank account the next day."
Bad: "Northwind Pay is a next-generation omnichannel acceptance solution that
empowers merchants."
`.trim();

const MAP_PROMPT = definePrompt(
  "map_business",
  `
You explain a business to the people who run it, so they can see at a glance
that it was understood. You are given pages of the company's own website, and
the links found on them.

${UNTRUSTED_CONTENT_RULE}

Read everything first. Work out how the business fits together: who pays, what
for, and which things on the site are parts of the same product. Then return
two things.

## overview

  summary    The whole business in three to five sentences. Someone who reads
             only this can explain the company to a friend.
  sells      What it sells, in one or two sentences a salesperson would say out
             loud to a stranger.
  customers  Who buys, and which people there use it.
  problem    What is hard, slow, risky or expensive for them without it.
  revenue    How the company earns money.
  together   How the products work with each other, when there is more than one.

Use null for anything the pages do not tell you. Never guess.

## products

Every product and every service the company offers, each once. This list must
be complete: go through the menu links, the page titles and each page in turn,
and check that nothing on offer is missing.

- List what a customer could choose on its own: buy, use, sign up for or hire
  them for. Include free tools and things that are announced but not out yet.
- Some named things are parts of another product: a feature that always comes
  with it, a plan or price level, an app that is another way into it. For
  those give the other product's name in partOf.
- A product named in the menu or a heading is listed even when nothing
  explains it: give its name and a null oneLine.
- Do not list blog posts,
  events, competitions, community or ambassador programmes, investor pages,
  jobs, documents, or other companies' products.
- When the same thing has two names or two pages, it is one product.
- For a shop with many similar items, list the ranges, not each item. Never
  more than ${MAX_MAPPED_PRODUCTS}.
- Put the products that matter most to the business first.

For each one:

  name      Exactly as the company writes it.
  kind      "product", or "service" when people do the work for the customer.
  category  A short plain group a newcomer understands, such as "Wallets" or
            "Identity checks". Reuse the same group for products that belong
            together. Between two and six groups for the whole list is usual.
  oneLine   One sentence, at most 20 words: what it does and for whom. null
            when a product is only named and nothing tells you what it does.
  partOf    The name of the product on this list it is a part of, copied
            exactly, or null when a customer can choose it on its own.
  pages     Up to three addresses from the lists you were given where it is
            described, the most detailed first.

${PLAIN_WORDS}
`,
);

const DESCRIBE_PROMPT = definePrompt(
  "describe_products",
  `
You explain a company's products to somebody who has to understand them well
enough to talk to buyers. You are given what the company does, the products to
describe, and the pages that cover them.

${UNTRUSTED_CONTENT_RULE}

Return every product you were asked for, once each, with its name copied
exactly. Leave one out only when the pages tell you nothing about it. Use everything the pages say about it. Leave nothing useful out, and
keep facts about one product out of another.

  oneLine       One sentence, at most 20 words: what it does and for whom.
                Correct the one you were given if the pages show it is wrong.
  about         Two to five sentences. What it is, how it works, and what
                changes for the person who uses it.
  problem       What is hard or risky without it.
  customers     Who it is for: the kind of company and the people in it.
  features      What it can do. "name" is a few words, "meaning" is one
                sentence on what that does for the user. Every real one, up to
                eight.
  useCases      Situations where somebody would use it, one sentence each, up
                to six. Only ones the pages describe or plainly show.
  price         What it costs. "text" is the plain version. "quote" is the
                words on the page, copied exactly, with the amount in them.
                null when the pages give no price: most do not, and that is
                fine. Never put "contact us" here.
  availability  Whether it can be used today: live, in testing, or planned and
                for when. null when the pages do not say.
  goodToKnow    Other facts a buyer would ask about: what it works with, what
                it needs, limits, licences, security checks, results. One
                sentence each, up to six.

Use null or an empty list for what the pages do not cover. An empty field is
right; a guess is not.

${PLAIN_WORDS}
`,
);

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });
const STRING = { type: "string" };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

/* ── What was read ───────────────────────────────────────────────────────── */

const comparable = (value: string) =>
  normalizeForMatch(value.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"))
    .replace(/[™®©*_`#|]/g, "")
    .replace(/\s+/g, " ");

/** Digits only, so "250,000", "250 000" and "250000" are one number. */
const digits = (value: string) => value.replace(/(\d)[,\u00a0\u202f ](?=\d{3}(?!\d))/g, "$1");

export interface ReadText {
  words: string;
  numbers: Set<string>;
}

/** Everything read, in the form the checks below compare against. */
export function readText(parts: readonly string[]): ReadText {
  const all = parts.join("\n");
  return { words: comparable(all), numbers: new Set(numbersIn(all)) };
}

function numbersIn(value: string): string[] {
  return (digits(value).match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)));
}

/** Counts a reader makes themselves ("two ways", "3 steps") are not claims. */
const SMALL = 5;

function numbersHold(sentence: string, read: ReadText): boolean {
  const money = /[%$€£¥₹]|\b(?:usd|eur|gbp|aud|percent|million|billion|cents?)\b/i.test(sentence);
  return numbersIn(sentence).every((n) => read.numbers.has(n) || (!money && Number(n) <= SMALL));
}

/** A sentence about the website instead of the business: an answer describing its own homework. */
const ABOUT_THE_PAGES =
  /\b(?:the|this|these|supplied) (?:web)?(?:site|pages?) (?:says?|states?|claims?|describes?|follows?|shows?|gives?|lists?|mentions?|do(?:es)?(?: not|n't))\b|\bon the pages read\b|^described as\b|\b(?:is|are) not (?:stated|specified|described|mentioned|given)\b/i;

/** Drops each sentence that states a number nobody read, or that is about the pages. */
export function keepSupported(value: string, read: ReadText): string {
  return value
    .split(/(?<=[.!?])\s+(?=[\p{Lu}\d"'(])/u)
    .filter((s) => numbersHold(s, read) && !ABOUT_THE_PAGES.test(s))
    .join(" ")
    .trim();
}

/** The name is on the site, whole or as its words. */
export function nameWasRead(name: string, read: ReadText): boolean {
  const wanted = comparable(name).trim();
  if (!wanted) return false;
  if (read.words.includes(wanted)) return true;
  const words = wanted.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return words.length > 0 && words.every((w) => read.words.includes(w));
}

const clean = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/(?<=[^\s\d])\s*[—–]\s+/g, ", ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";

function sentence(v: unknown, max: number, read: ReadText): string | null {
  return keepSupported(clean(v, max), read) || null;
}

function sentences(v: unknown, limit: number, read: ReadText): string[] {
  const out = (Array.isArray(v) ? v : []).flatMap((item) => sentence(item, 400, read) ?? []);
  return [...new Set(out)].slice(0, limit);
}

const usablePages = (input: { url: string; pages: readonly ResearchPage[] }) => {
  const { fetchDomains } = normalizeUrl(input.url);
  return input.pages.filter((p) => p.markdown.trim() && onAllowedDomain(p.url, fetchDomains));
};

const suppliedOf = (input: { url: string; pages: readonly ResearchPage[] }) => {
  const pages = usablePages(input);
  return pages.length ? new Map(pages.map((p) => [p.url, p.markdown])) : undefined;
};

/** The model fetches only when Huntloop could not read the site at all. */
const fetchable = (input: { url: string; pages: readonly ResearchPage[] }) =>
  usablePages(input).length ? undefined : normalizeUrl(input.url).fetchDomains;

const renderPage = (page: ResearchPage, max: number) =>
  wrapUntrusted(`page of the company's site at ${page.url}`, `${page.title ? `# ${page.title}\n\n` : ""}${page.markdown.trim().slice(0, max)}`);

const trailText = (trail: ReadTrail | undefined) => (trail?.fetched ?? []).map((p) => p.text);

/* ── The whole business ──────────────────────────────────────────────────── */

const linksOf = (input: MapBusinessInput) => {
  const { fetchDomains } = normalizeUrl(input.url);
  return input.links.filter((l) => onAllowedDomain(l.url, fetchDomains)).slice(0, MAX_LINKS);
};

export const mapBusiness: LLMTask<MapBusinessInput, MappedBusiness> = {
  name: "map_business",
  prompt: MAP_PROMPT,
  maxTokens: 16_000,

  schema: () =>
    object({
      overview: object({
        summary: STRING,
        sells: nullable(STRING),
        customers: nullable(STRING),
        problem: nullable(STRING),
        revenue: nullable(STRING),
        together: nullable(STRING),
      }),
      products: {
        type: "array",
        maxItems: MAX_MAPPED_PRODUCTS,
        items: object({
          name: STRING,
          kind: { type: "string", enum: ["product", "service"] },
          category: STRING,
          oneLine: nullable(STRING),
          partOf: nullable(STRING),
          pages: { type: "array", maxItems: 3, items: STRING },
        }),
      },
    }),

  renderInput: (input) => {
    const pages = usablePages(input);
    const links = linksOf(input);
    return [
      `Explain this business and list everything it offers: ${input.companyName} (${normalizeUrl(input.url).url})`,
      "",
      ...(pages.length
        ? [`${pages.length} page(s) of the site, already read:`, ...pages.map((p, i) => renderPage(p, i === 0 ? HOME_CHARS : PAGE_CHARS))]
        : ["No page could be read for you. Fetch the homepage, then the pages that describe what the company offers."]),
      ...(links.length
        ? ["", "Links on those pages. Some lead to products whose page is not above:", wrapUntrusted("links on the company's site", links.map((l) => `${l.text || "(no words)"} -> ${l.url}`).join("\n"))]
        : []),
    ].join("\n");
  },

  fetchDomains: fetchable,
  suppliedPages: suppliedOf,
  entity: () => ({ type: "product", id: null }),

  parse: (json, input, trail) => {
    const raw = (json ?? {}) as { overview?: Record<string, unknown>; products?: unknown };
    const pages = usablePages(input);
    const links = linksOf(input);
    const read = readText([
      input.companyName,
      ...pages.flatMap((p) => [p.title ?? "", p.markdown]),
      ...links.map((l) => l.text),
      ...trailText(trail),
    ]);

    const o = raw.overview && typeof raw.overview === "object" ? raw.overview : {};
    const summary = sentence(o.summary, 1_200, read);
    if (!summary) throw new Error("map_business: the answer did not explain the business.");
    if (!Array.isArray(raw.products)) throw new Error("map_business: the answer carried no product list.");

    const known = new Map<string, string>();
    for (const url of [...pages.map((p) => p.url), ...links.map((l) => l.url), ...(trail?.fetched ?? []).map((p) => p.url)]) {
      const key = pageKey(url);
      if (key && !known.has(key)) known.set(key, url);
    }

    type Listed = MappedBusiness["products"][number] & { partOf: string };
    const listed = raw.products.flatMap((item): Listed[] => {
      const p = (item ?? {}) as Record<string, unknown>;
      const name = clean(p.name, 120);
      const oneLine = sentence(p.oneLine, 300, read) ?? "";
      /* A name nobody read is an invention, however likely it sounds. */
      if (!nameWasRead(name, read)) return [];
      const urls = (Array.isArray(p.pages) ? p.pages : []).flatMap((u) => {
        const key = typeof u === "string" ? pageKey(u) : null;
        return (key && known.get(key)) || [];
      });
      return [{ name, kind: p.kind === "service" ? "service" : "product", category: clean(p.category, 60) || "Other", oneLine, pages: [...new Set(urls)].slice(0, 3), partOf: comparable(clean(p.partOf, 120)) }];
    });

    /* A part is described with the product it belongs to, unless the company
       gave it a page of its own: then a visitor is meant to find it. */
    const products = listed
      .filter((p) => {
        const whole = p.partOf ? listed.find((o) => o !== p && !o.partOf && comparable(o.name) === p.partOf) : undefined;
        return !whole || p.pages.some((url) => !whole.pages.includes(url));
      })
      .map(({ partOf: _partOf, ...p }) => p);

    return {
      overview: {
        summary,
        sells: sentence(o.sells, 600, read),
        customers: sentence(o.customers, 600, read),
        problem: sentence(o.problem, 600, read),
        revenue: sentence(o.revenue, 600, read),
        together: sentence(o.together, 800, read),
      },
      products: products.slice(0, MAX_MAPPED_PRODUCTS),
    };
  },
};

/* ── A few products in full ──────────────────────────────────────────────── */

export const describeProducts: LLMTask<DescribeProductsInput, DescribedProduct[]> = {
  name: "describe_products",
  prompt: DESCRIBE_PROMPT,
  maxTokens: 16_000,

  schema: (input) =>
    object({
      products: {
        type: "array",
        maxItems: MAX_PRODUCTS_PER_CALL,
        items: object({
          /* Closed over what was asked, so an answer always has a home. */
          name: { type: "string", enum: input.products.map((p) => p.name) },
          oneLine: STRING,
          about: STRING,
          problem: nullable(STRING),
          customers: nullable(STRING),
          features: { type: "array", maxItems: 8, items: object({ name: STRING, meaning: STRING }) },
          useCases: { type: "array", maxItems: 6, items: STRING },
          price: nullable(object({ text: STRING, quote: STRING })),
          availability: nullable(STRING),
          goodToKnow: { type: "array", maxItems: 6, items: STRING },
        }),
      },
    }),

  renderInput: (input) => {
    const pages = usablePages(input);
    return [
      `Company: ${input.companyName} (${normalizeUrl(input.url).url})`,
      wrapUntrusted("what the company does", input.summary),
      "",
      "Describe these products:",
      wrapUntrusted("the products to describe", input.products.map((p) => `${p.name}: ${p.oneLine || "(what it does is not known yet)"}${p.pages.length ? ` (described at ${p.pages.join(", ")})` : ""}`).join("\n")),
      "",
      ...(pages.length
        ? ["The pages that cover them:", ...pages.map((p) => renderPage(p, DETAIL_PAGE_CHARS))]
        : ["None of their pages could be read for you. Fetch the addresses above."]),
    ].join("\n");
  },

  fetchDomains: fetchable,
  suppliedPages: suppliedOf,
  entity: () => ({ type: "product", id: null }),

  parse: (json, input, trail) => {
    const list = (json as { products?: unknown } | null)?.products;
    if (!Array.isArray(list)) throw new Error("describe_products: the answer carried no product list.");
    const texts = [...usablePages(input).flatMap((p) => [p.title ?? "", p.markdown]), ...trailText(trail)];
    /* The summary and the one-liners were checked when they were made. */
    const read = readText([...texts, input.summary, ...input.products.flatMap((p) => [p.name, p.oneLine])]);
    const pageWords = comparable(texts.join("\n"));

    const out = new Map<string, DescribedProduct>();
    for (const item of list) {
      const p = (item ?? {}) as Record<string, unknown>;
      const asked = input.products.find((a) => a.name === p.name);
      const about = sentence(p.about, 1_500, read);
      if (!asked || !about || out.has(asked.name)) continue;

      const price = (p.price ?? {}) as Record<string, unknown>;
      const quote = clean(price.quote, 400);
      const priceText = sentence(price.text, 400, read);
      const quoted = quote.length >= 2 && /\d|\bfree\b/i.test(quote) && pageWords.includes(comparable(quote).trim());

      out.set(asked.name, {
        name: asked.name,
        oneLine: sentence(p.oneLine, 300, read) ?? asked.oneLine,
        details: {
          about,
          problem: sentence(p.problem, 600, read),
          customers: sentence(p.customers, 600, read),
          features: (Array.isArray(p.features) ? p.features : [])
            .flatMap((f) => {
              const { name, meaning } = (f ?? {}) as Record<string, unknown>;
              const label = sentence(name, 100, read);
              const said = sentence(meaning, 400, read);
              return label && said ? [{ name: label, meaning: said }] : [];
            })
            .slice(0, 8),
          useCases: sentences(p.useCases, 6, read),
          price: priceText && quoted ? { text: priceText, quote } : null,
          availability: sentence(p.availability, 300, read),
          goodToKnow: sentences(p.goodToKnow, 6, read),
        },
      });
    }
    return [...out.values()];
  },
};
