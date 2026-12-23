import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import robots from "../app/robots";
import { sentenceCase } from "./sentence-case";

/**
 * What a customer reads, checked in the source.
 *
 * Screens told customers to set `CRON_SECRET`, edit `apps/web/.env.local` and
 * apply migration 0044. None of that is theirs to do. The operator's page
 * (/ops, admins only) and the health check are where such words belong.
 */
const ROOT = join(__dirname, "../../..");
const files = (...paths: string[]) =>
  execSync(`git ls-files --cached --others --exclude-standard -- ${paths.map((p) => `"${p}"`).join(" ")}`, { cwd: ROOT, encoding: "utf8" })
    .split("\n")
    .filter(Boolean);
const read = (f: string) => readFileSync(join(ROOT, f), "utf8").replace(/\r\n/g, "\n");

/** Source with comments blanked, so a comment may name what the text may not. */
const spoken = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/^\s*\/\/.*$/gm, "");

const TECHNICAL = /CRON_SECRET|_API_KEY|_ENCRYPTION_KEY|\/api\/jobs\/tick|\.env\b|[Mm]igration 0\d+|OAuth credentials|(?:No|A) model (?:is )?connect/;

describe("words on customer screens", () => {
  it("name no secret, file, endpoint or migration", () => {
    const seen = files("apps/web/app/(app)", "apps/web/app/(onboarding)", "apps/web/app/api/mailboxes", "apps/web/lib/ai")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|\/ops\//.test(f))
      .flatMap((f) =>
        spoken(read(f))
          .split("\n")
          .map((line, i) => ({ at: `${f}:${i + 1}`, line: line.trim() }))
          .filter(({ line }) => TECHNICAL.test(line.replace(/process\.env\.\w+/g, ""))),
      );
    expect(seen.map((s) => `${s.at} ${s.line}`)).toEqual([]);
  });

  it("point at settings by the name the menu gives them", () => {
    const stale = files("apps/web/app", "apps/web/lib", "packages/jobs/src").filter(
      (f) => /\.tsx?$/.test(f) && !/generated|\.test\./.test(f) && /Settings → ICP/.test(spoken(read(f))),
    );
    expect(stale).toEqual([]);
  });

  it("never show a status, role or kind as the database spells it", () => {
    const raw = files("apps/web/app/(app)")
      .filter((f) => f.endsWith(".tsx") && !f.includes("/ops/"))
      .flatMap((f) => [
        ...[...read(f).matchAll(/<Badge[^>]*>\s*\{(?:\w+\.)*(?:status|kind|role)\}\s*<\/Badge>/g)].map((m) => `${f} ${m[0].replace(/\s+/g, " ")}`),
        ...[...read(f).matchAll(/<option[^>]*value=\{([srl])\}[^>]*>\s*\{\1\}\s*<\/option>/g)].map((m) => `${f} ${m[0].replace(/\s+/g, " ")}`),
      ]);
    expect(raw).toEqual([]);
  });

  it("show a stored value as words", () => {
    expect(sentenceCase("meeting_requested")).toBe("Meeting requested");
    expect(sentenceCase("open")).toBe("Open");
    expect(sentenceCase("")).toBe("");
  });
});

describe("page widths", () => {
  it("are one of three: reading, working, board", () => {
    const odd = files("apps/web/app/(app)")
      .filter((f) => f.endsWith(".tsx"))
      .flatMap((f) => [...read(f).matchAll(/hl-page[^"`]*?max-w-\[(\d+)px\]/g)].map((m) => ({ f, width: m[1] })))
      .filter(({ width }) => !["880", "1200", "1600"].includes(width!));
    expect(odd).toEqual([]);
  });
});

describe("stylesheets", () => {
  it("keep @keyframes at the top level, where a browser reads them", () => {
    const nested = files("apps/web/app", "packages/ui/src")
      .filter((f) => f.endsWith(".css"))
      .flatMap((f) => {
        const css = read(f).replace(/\/\*[\s\S]*?\*\//g, "");
        /* An at-rule may hold them (@media, @supports, @layer); a selector may not. */
        const open: string[] = [];
        const bad: string[] = [];
        let from = 0;
        for (let i = 0; i < css.length; i++) {
          if (css[i] === "{") {
            const head = css.slice(from, i).trim();
            if (/^@keyframes/.test(head) && open.some((h) => !h.startsWith("@"))) bad.push(`${f} ${head}`);
            open.push(head);
          } else if (css[i] === "}") open.pop();
          else if (css[i] !== ";") continue;
          from = i + 1;
        }
        return bad;
      });
    expect(nested).toEqual([]);
  });
});

describe("robots.txt", () => {
  const rule = [robots().rules].flat()[0]!;
  const longest = (paths: string | string[] | undefined, path: string) =>
    Math.max(
      0,
      ...[paths ?? []]
        .flat()
        .filter((p) => new RegExp(`^${p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}`).test(path))
        .map((p) => p.length),
    );
  const crawlable = (path: string) => longest(rule.allow, path) >= longest(rule.disallow, path);

  it("lets a crawler fetch what draws the page", () => {
    expect(crawlable("/_next/static/chunks/main.css")).toBe(true);
    expect(crawlable("/_next/static/media/font.woff2")).toBe(true);
    expect(crawlable("/_next/image?url=x")).toBe(true);
  });

  it("still keeps workspaces out", () => {
    expect(crawlable("/acme/dashboard")).toBe(false);
    expect(crawlable("/acme/opportunities/1")).toBe(false);
    expect(crawlable("/changelog/earlier")).toBe(true);
  });
});
