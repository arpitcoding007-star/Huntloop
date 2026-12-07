/**
 * A web page as Markdown, without a browser (web-reading plan, phase 2).
 *
 * Headings, lists, tables and links survive, because those carry what a
 * pricing page or a product page says: a plan table flattened into one line
 * of words is the difference between "$49 per seat" and noise.
 *
 * Dropped: the page's furniture (`nav`, `aside`, forms, the site header and
 * footer outside the main content), anything marked as navigation, a banner,
 * a dialog or hidden, and cookie or consent overlays by class or id. When the
 * page has a `main` (or failing that an `article`), only that is kept.
 *
 * This is new output beside `extract()`'s `text`, never a replacement for it:
 * content hashes and page-change fingerprints are computed from `text`, and
 * changing it would fire a "page changed" event for every watched page.
 *
 * Like the feed reader, it is a tokenizer and a stack, not an HTML parser:
 * the input is hostile, and this has no entities to expand, nothing to fetch
 * and no recursion to blow.
 */
import { absolute, decodeEntities } from "../extract.ts";

/** Markdown past this is cut; a page is not a book. */
export const MAX_MARKDOWN_CHARS = 60_000;

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const ALWAYS_DROP = new Set(["nav", "aside", "form", "button", "select", "dialog", "menu", "object", "canvas", "video", "audio", "map"]);
/** Dropped only outside the main content: an article's own header holds its title. */
const CHROME = new Set(["header", "footer"]);
const DROP_ROLES = /^(navigation|banner|contentinfo|dialog|alertdialog|search|menu|menubar|complementary)$/i;
const OVERLAY = /(^|[\s_-])(cookie|consent|gdpr|cmp|onetrust|newsletter-popup|skip-link|visually-hidden|sr-only)/i;
/** List indentation, kept apart from spaces until the end so tidying cannot collapse it. */
const INDENT = "\u0001";
const BLOCKS = new Set(["p", "div", "section", "article", "main", "header", "footer", "figure", "figcaption", "address", "dl", "dt", "dd", "details", "summary", "center"]);

interface Frame {
  tag: string;
  /** What has been written inside this element so far. */
  out: string[];
  href?: string | null;
  /** For a list: "ul" or "ol", and the next number. */
  ordered?: boolean;
  index?: number;
  /** For a table row: its cells; for a table: its rows. */
  cells?: string[];
  rows?: { cells: string[]; header: boolean }[];
  header?: boolean;
}

export function htmlToMarkdown(html: string, baseUrl: string): string {
  const cleaned = html
    .replace(/<head\b[\s\S]*?<\/head>/i, " ")
    .replace(/<(script|style|noscript|svg|template|textarea|iframe)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const scopeTag = /<main[\s>]/i.test(cleaned) ? "main" : /<article[\s>]/i.test(cleaned) ? "article" : null;
  let inScope = scopeTag ? 0 : 1; // depth inside the kept region; 1+ means emitting
  let scopeDone = false;

  const root: Frame = { tag: "#root", out: [] };
  const stack: Frame[] = [root];
  const top = () => stack[stack.length - 1]!;
  let skip: string[] = []; // open tags inside a dropped element
  let listDepth = 0;
  let pre = 0;

  const token = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)|</g;
  for (let m = token.exec(cleaned); m; m = token.exec(cleaned)) {
    const [, slash, rawTag, attrs = "", text] = m;

    if (text !== undefined || (!rawTag && m[0] === "<")) {
      if (skip.length || inScope === 0 || scopeDone) continue;
      const value = decodeEntities(text ?? "<");
      top().out.push(pre ? value : value.replace(/\s+/g, " "));
      continue;
    }

    const tag = rawTag!.toLowerCase();
    const closing = slash === "/";
    const selfClosing = VOID.has(tag) || /\/\s*$/.test(attrs);

    /* Inside a dropped element: only track nesting until it closes. */
    if (skip.length) {
      if (closing) {
        const at = skip.lastIndexOf(tag);
        if (at >= 0) skip = skip.slice(0, at);
      } else if (!selfClosing) {
        skip.push(tag);
      }
      continue;
    }

    /* The kept region: count its own tag's nesting. */
    if (scopeTag && tag === scopeTag && !scopeDone) {
      if (!closing) inScope++;
      else if (inScope > 0 && --inScope === 0) scopeDone = true;
      continue;
    }
    if (inScope === 0 || scopeDone) continue;

    if (!closing && !selfClosing && shouldDrop(tag, attrs, Boolean(scopeTag))) {
      skip = [tag];
      continue;
    }

    if (closing) {
      closeTag(tag);
      continue;
    }

    switch (tag) {
      case "br":
        top().out.push("\n");
        continue;
      case "hr":
        top().out.push("\n\n");
        continue;
      case "img":
        continue;
      case "a":
        stack.push({ tag, out: [], href: absolute(attribute(attrs, "href"), baseUrl) });
        continue;
      case "ul":
      case "ol":
        listDepth++;
        stack.push({ tag, out: [], ordered: tag === "ol", index: 1 });
        continue;
      case "table":
        stack.push({ tag, out: [], rows: [] });
        continue;
      case "tr":
        stack.push({ tag, out: [], cells: [], header: false });
        continue;
      case "pre":
        pre++;
        stack.push({ tag, out: [] });
        continue;
      default:
        if (selfClosing) continue;
        stack.push({ tag, out: [] });
    }
  }
  while (stack.length > 1) closeTag(top().tag);

  return tidy(root.out.join("")).replace(new RegExp(INDENT, "g"), "  ");

  /* ── closing an element writes it into its parent ─────────────────────── */

  function closeTag(tag: string): void {
    const at = stack.map((f) => f.tag).lastIndexOf(tag);
    if (at <= 0) return; // a stray close tag
    while (stack.length - 1 >= at) {
      const frame = stack.pop()!;
      write(frame, top());
    }
  }

  function write(frame: Frame, parent: Frame): void {
    const inner = frame.out.join("");
    const flat = inner.replace(/\s+/g, " ").trim();
    switch (frame.tag) {
      case "h1": case "h2": case "h3": case "h4": case "h5": case "h6": {
        const level = Math.min(Number(frame.tag[1]), 4);
        if (flat) parent.out.push(`\n\n${"#".repeat(level)} ${flat}\n\n`);
        return;
      }
      case "a": {
        if (!flat) return;
        parent.out.push(frame.href && !/^(?:https?:\/\/[^/]+)?\/?#/.test(frame.href) ? `[${flat}](${frame.href})` : flat);
        return;
      }
      case "strong": case "b":
        if (flat) parent.out.push(` **${flat}** `);
        return;
      case "em": case "i":
        if (flat) parent.out.push(` _${flat}_ `);
        return;
      case "code":
        if (pre) parent.out.push(inner);
        else if (flat) parent.out.push(` \`${flat}\` `);
        return;
      case "pre":
        pre = Math.max(0, pre - 1);
        if (inner.trim()) parent.out.push(`\n\n\`\`\`\n${inner.replace(/^\n+|\s+$/g, "")}\n\`\`\`\n\n`);
        return;
      case "blockquote":
        if (flat) parent.out.push(`\n\n${tidy(inner).split("\n").map((l) => `> ${l}`).join("\n")}\n\n`);
        return;
      case "ul": case "ol":
        listDepth = Math.max(0, listDepth - 1);
        parent.out.push(listDepth === 0 ? `\n\n${inner}\n\n` : `\n${inner}\n`);
        return;
      case "li": {
        const list = parent.tag === "ul" || parent.tag === "ol" ? parent : null;
        const marker = list?.ordered ? `${list.index!++}.` : "-";
        const indent = INDENT.repeat(Math.max(0, listDepth - 1));
        const body = tidy(inner).split("\n").filter(Boolean);
        if (!body.length) return;
        /* A nested list's lines already carry their own depth. */
        const rest = body.slice(1).map((l) => (l.startsWith(INDENT) || /^(?:-|\d+\.) /.test(l) ? `\n${l}` : `\n${indent}${INDENT}${l}`));
        parent.out.push(`\n${indent}${marker} ${body[0]}${rest.join("")}`);
        return;
      }
      case "th": case "td": {
        const row = [...stack].reverse().find((f) => f.tag === "tr");
        if (row) {
          row.cells!.push(flat.replace(/\|/g, "\\|"));
          if (frame.tag === "th") row.header = true;
        } else if (flat) {
          parent.out.push(` ${flat} `);
        }
        return;
      }
      case "tr": {
        const table = [...stack].reverse().find((f) => f.tag === "table");
        if (table && frame.cells!.length) table.rows!.push({ cells: frame.cells!, header: frame.header! });
        return;
      }
      case "thead": case "tbody": case "tfoot": case "caption":
        if (frame.tag === "caption" && flat) parent.out.push(`\n\n${flat}\n`);
        return;
      case "table": {
        const rows = frame.rows!;
        if (!rows.length) {
          if (flat) parent.out.push(`\n\n${flat}\n\n`);
          return;
        }
        const width = Math.max(...rows.map((r) => r.cells.length));
        const line = (cells: string[]) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? "").join(" | ")} |`;
        const [head, ...body] = rows[0]!.header ? rows : [{ cells: Array<string>(width).fill(""), header: true }, ...rows];
        parent.out.push(
          `\n\n${[line(head!.cells), `| ${Array<string>(width).fill("---").join(" | ")} |`, ...body.map((r) => line(r.cells))].join("\n")}\n\n`,
        );
        return;
      }
      default:
        if (BLOCKS.has(frame.tag)) parent.out.push(`\n\n${inner}\n\n`);
        else parent.out.push(inner);
    }
  }
}

function shouldDrop(tag: string, attrs: string, hasScope: boolean): boolean {
  if (ALWAYS_DROP.has(tag)) return true;
  if (CHROME.has(tag) && !hasScope) return true;
  if (/\shidden(?:\s|=|$)/i.test(` ${attrs}`) || /aria-hidden\s*=\s*["']?true/i.test(attrs)) return true;
  const role = attribute(attrs, "role");
  if (role && DROP_ROLES.test(role.trim())) return true;
  const marks = `${attribute(attrs, "class") ?? ""} ${attribute(attrs, "id") ?? ""}`;
  return OVERLAY.test(marks);
}

function attribute(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(attrs);
  if (!m) return null;
  return decodeEntities(m[1] ?? m[2] ?? m[3] ?? "");
}

function tidy(markdown: string): string {
  const out = markdown
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").replace(/\s+$/, "").replace(/^ (?=\S)/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return out.length > MAX_MARKDOWN_CHARS ? `${out.slice(0, MAX_MARKDOWN_CHARS).replace(/\s+\S*$/, "")}\n\n…` : out;
}
