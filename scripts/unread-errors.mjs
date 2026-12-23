/**
 * Database calls whose `error` nobody looks at, found by syntax tree.
 *
 * The client returns an error rather than throwing one, so a read that takes
 * only `data` cannot tell "nothing there" from "did not answer". `must` and
 * `optional` (packages/db/src/read.ts) are the two ways to say which was
 * meant, and `mustSave` and `trySave` for a save, which otherwise reports
 * success either way. REL-C11 and REL-C12 in audit.mjs run this; on its own it lists what is left:
 *
 *   node scripts/unread-errors.mjs
 */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const HELPED = /^(must|optional|mustSave|trySave)(<any>)?\(/;
/** Helpers that take a query and hand its error back. */
const PASSES_ERROR_ON = /inChunks|allRows/;

/** The table or function a query names, not looking inside unrelated callbacks. */
function target(node, sf) {
  let hit = null;
  const visit = (x) => {
    if (hit) return;
    if (ts.isArrowFunction(x) && !(ts.isCallExpression(x.parent) && PASSES_ERROR_ON.test(x.parent.expression.getText(sf)))) return;
    /* `scope.organization(columns)`: the workspace's own row. */
    if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.name.text === "organization" && /(^|\.)scope$/.test(x.expression.expression.getText(sf))) {
      hit = "organizations";
      return;
    }
    if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.arguments[0] && ts.isStringLiteral(x.arguments[0])) {
      const verb = x.expression.name.text;
      const on = x.expression.expression.getText(sf);
      if ((["from", "rpc"].includes(verb) && !["Array", "Buffer"].includes(on)) || (["select", "insert", "update", "upsert", "delete"].includes(verb) && /(^|\.)scope$/.test(on))) {
        hit = x.arguments[0].text;
        return;
      }
    }
    ts.forEachChild(x, visit);
  };
  visit(node);
  return hit;
}

/** Whether `name.error` is read, or `name` is handed on whole, in its block. */
function errorIsSeen(name, node) {
  let scope = node;
  while (scope && !ts.isBlock(scope) && !ts.isSourceFile(scope)) scope = scope.parent;
  let seen = false;
  const visit = (x) => {
    if (seen) return;
    if (ts.isIdentifier(x) && x.text === name) {
      const p = x.parent;
      if (ts.isPropertyAccessExpression(p) && p.expression === x) seen = p.name.text === "error";
      else seen = !(ts.isVariableDeclaration(p) || ts.isBindingElement(p) || (ts.isPropertyAssignment(p) && p.name === x) || (ts.isPropertyAccessExpression(p) && p.name === x));
      if (seen) return;
    }
    ts.forEachChild(x, visit);
  };
  visit(scope);
  return seen;
}

export function unreadErrors(file, source) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const reads = [];
  const writes = [];
  const at = (n, what) => `${file}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1} ${what}`;
  const check = (binding, query, node) => {
    const what = target(query, sf);
    /* Either branch of `ids.length ? must(…) : …` counts as helped. */
    const parts = ts.isConditionalExpression(query) ? [query.whenTrue, query.whenFalse] : [query];
    if (!what || parts.every((p) => HELPED.test(p.getText(sf)) || !target(p, sf))) return;
    if (parts.some((p) => HELPED.test(p.getText(sf)))) return;
    if (ts.isObjectBindingPattern(binding)) {
      const names = binding.elements.map((e) => (e.propertyName ?? e.name).getText(sf));
      if (names.some((n) => n === "data" || n === "count") && !names.includes("error")) reads.push(at(node, what));
    } else if (ts.isIdentifier(binding) && !errorIsSeen(binding.text, node)) reads.push(at(node, what));
  };
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && n.initializer) {
      let init = n.initializer;
      while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression;
      if (ts.isAwaitExpression(init)) {
        const e = init.expression;
        if (ts.isCallExpression(e) && e.expression.getText(sf) === "Promise.all" && ts.isArrayBindingPattern(n.name) && e.arguments[0] && ts.isArrayLiteralExpression(e.arguments[0])) {
          n.name.elements.forEach((el, i) => {
            const query = e.arguments[0].elements[i];
            if (query && !ts.isOmittedExpression(el)) check(el.name, query, el);
          });
        } else if (!e.getText(sf).startsWith("Promise.all")) check(n.name, e, n);
      }
    }
    if (ts.isExpressionStatement(n) && ts.isAwaitExpression(n.expression) && !HELPED.test(n.expression.expression.getText(sf)) && /\.(insert|update|upsert|delete|rpc)\(/.test(n.expression.getText(sf))) {
      const what = target(n.expression, sf);
      if (what) writes.push(at(n, what));
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return { reads, writes };
}

/** Every one in the app and the engine. */
export function scan(root = ".") {
  const files = execSync("git ls-files apps/web/app apps/web/lib packages", { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((f) => (/\/src\//.test(f) || f.startsWith("apps/web/")) && /\.tsx?$/.test(f) && !/\.test\./.test(f));
  const reads = [];
  const writes = [];
  for (const f of files) {
    const found = unreadErrors(f, readFileSync(`${root}/${f}`, "utf8"));
    reads.push(...found.reads);
    writes.push(...found.writes);
  }
  return { reads, writes };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { reads, writes } = scan();
  console.log(`${reads.length} reads\n  ${reads.join("\n  ")}\n\n${writes.length} writes\n  ${writes.join("\n  ")}`);
}
