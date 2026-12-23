// Does every column the app NAMES in a Supabase query still exist in the database?
//
//   node scripts/check-query-columns.mjs                    # src/ against dev (the default environment)
//   node scripts/check-query-columns.mjs --env production   # src/ against production: READ-ONLY, one catalogue read
//   node scripts/check-query-columns.mjs --verbose          # also list what it could not read
//
// Why it exists (docs/decisions/2026-12-23-string-column-lists-are-unchecked.md): a column list is a
// STRING (`.select("id, name, colour_th")`). TypeScript does not look inside it, lint does not, the build
// does not, and no unit test reads a database. Migration 0600 dropped residents.colour_th while two pages
// still named it; every gate was green and both pages failed on the first read (CR-47). This script is the
// reading the gates cannot take: it parses src/ with the TypeScript compiler, and for every
// `.from("<table>")` chain it checks, against information_schema.columns of the target database,
//   - each column in `.select("...")` (a literal, or a const string in the same file or imported by name),
//   - the first argument of the filter and order calls (`.eq`, `.neq`, `.in`, `.is`, `.gt`…, `.order`, …),
//   - the keys of an object literal handed to `.insert`, `.update` or `.upsert`.
//
// What it CANNOT see, so a clean run is not a proof: a column list built at run time (it counts these and
// lists them under --verbose), a table name that is not a string literal, `.rpc()` arguments and what a
// function returns, `.or("…")` filter strings, columns of an embedded relation reached through a foreign-key
// hint it cannot resolve to a table, and raw SQL in scripts/ and worker/. It reads a database, so it is not
// one of the four gates and is not in CI: run it after applying a migration that drops or renames anything,
// and against production in the release pre-flight once production's migrations are applied.
//
// Exit 0 when every column it could read exists; 1 when one does not; 2 on a usage or connection fault.
// It writes nothing anywhere.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import ts from "typescript";
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";

const { name: envName, rest } = parseEnvArg(process.argv.slice(2));
const verbose = rest.includes("--verbose");
const root = process.cwd();
const srcDir = join(root, "src");

const env = loadEnv(envName);
const token = env.SUPABASE_ACCESS_TOKEN;
if (!env.NEXT_PUBLIC_SUPABASE_URL || !token) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_ACCESS_TOKEN are required.");
  process.exit(2);
}
const ref = projectRef(env);

async function catalogue() {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: "select table_name, column_name from information_schema.columns where table_schema = 'public' order by 1, 2",
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`project ${ref}: ${res.status} ${text.slice(0, 200)}`);
  const map = new Map();
  for (const r of JSON.parse(text)) {
    if (!map.has(r.table_name)) map.set(r.table_name, new Set());
    map.get(r.table_name).add(r.column_name);
  }
  return map;
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
}

// ---- parse every file once; remember its top-level const strings so a named column list resolves ----
const files = walk(srcDir);
const parsed = new Map(); // path -> { sf, consts: Map<name, string|null>, imports: Map<local, {from, name}> }
for (const f of files) {
  const sf = ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const consts = new Map();
  const imports = new Map();
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) consts.set(d.name.text, d.initializer);
    } else if (ts.isImportDeclaration(st) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)) {
      for (const el of st.importClause.namedBindings.elements) {
        imports.set(el.name.text, { from: st.moduleSpecifier.text, name: (el.propertyName ?? el.name).text });
      }
    }
  }
  parsed.set(f, { sf, consts, imports });
}

function resolveModule(fromFile, spec) {
  const base = spec.startsWith("@/") ? join(srcDir, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(fromFile), spec) : null;
  if (!base) return null;
  for (const c of [base + ".ts", base + ".tsx", join(base, "index.ts"), join(base, "index.tsx")]) if (parsed.has(c)) return c;
  return null;
}

/** The string an expression evaluates to, when that can be read without running anything; else null. */
function stringOf(node, file, depth = 0) {
  if (!node || depth > 8) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression?.(node)) return stringOf(node.expression, file, depth + 1);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const a = stringOf(node.left, file, depth + 1);
    const b = stringOf(node.right, file, depth + 1);
    return a === null || b === null ? null : a + b;
  }
  if (ts.isTemplateExpression(node)) {
    let s = node.head.text;
    for (const span of node.templateSpans) {
      const v = stringOf(span.expression, file, depth + 1);
      if (v === null) return null;
      s += v + span.literal.text;
    }
    return s;
  }
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "join" && ts.isArrayLiteralExpression(node.expression.expression)) {
    const sep = node.arguments[0] ? stringOf(node.arguments[0], file, depth + 1) : ",";
    const parts = node.expression.expression.elements.map((e) => stringOf(e, file, depth + 1));
    return sep === null || parts.includes(null) ? null : parts.join(sep);
  }
  if (ts.isIdentifier(node)) {
    const p = parsed.get(file);
    // a const declared anywhere in the same file (function-local ones included)
    let found = p.consts.get(node.text) ?? null;
    if (!found) {
      const visit = (n) => {
        if (found) return;
        if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === node.text && n.initializer && (n.parent.flags & ts.NodeFlags.Const)) found = n.initializer;
        ts.forEachChild(n, visit);
      };
      visit(p.sf);
    }
    if (found) return stringOf(found, file, depth + 1);
    const imp = p.imports.get(node.text);
    if (imp) {
      const target = resolveModule(file, imp.from);
      const init = target && parsed.get(target).consts.get(imp.name);
      if (init) return stringOf(init, target, depth + 1);
    }
  }
  return null;
}

/** Split a PostgREST select list at its top-level commas. */
function splitTop(s) {
  const out = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

const problems = [];
const unread = [];
let checkedLists = 0, checkedCols = 0;

function checkSelect(list, table, cols, where, tables) {
  for (const item of splitTop(list)) {
    const paren = item.indexOf("(");
    if (paren >= 0) {
      // an embedded relation: `alias:rel!hint(cols)`. Check the inner list only when `rel` is itself a table.
      let head = item.slice(0, paren).trim();
      const inner = item.slice(paren + 1, item.lastIndexOf(")"));
      if (head.includes(":")) head = head.split(":").pop().trim();
      const rel = head.split("!")[0].trim();
      if (tables.has(rel)) checkSelect(inner, rel, tables.get(rel), where, tables);
      else if (rel !== "count" && cols.has(rel) === false) unread.push(`${where}: embedded "${rel}" is not a table name (a foreign-key column or hint); its inner columns were not checked`);
      continue;
    }
    let col = item;
    if (col.includes(":") && !col.includes("::")) col = col.split(":").pop();
    else if (/^[a-z_0-9]+:[^:]/i.test(col)) col = col.slice(col.indexOf(":") + 1);
    col = col.split("::")[0].split("->")[0].split(".")[0].trim();
    if (col === "*" || col === "" || col === "count") continue;
    checkedCols++;
    if (!cols.has(col)) problems.push(`${where}: ${table}.${col} does not exist (select)`);
  }
}

const FILTERS = new Set(["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in", "contains", "containedBy", "overlaps", "order", "not", "filter", "match", "textSearch", "rangeGt", "rangeGte", "rangeLt", "rangeLte"]);
const WRITES = new Set(["insert", "update", "upsert"]);

/** Walk down a call chain to its `.from("<table>")`, noting whether an embedded-resource option redirects a filter. */
function tableOfChain(node, file) {
  let cur = node;
  while (cur) {
    if (ts.isCallExpression(cur) && ts.isPropertyAccessExpression(cur.expression)) {
      if (cur.expression.name.text === "from" && cur.arguments.length === 1) return stringOf(cur.arguments[0], file) ?? undefined;
      if (cur.expression.name.text === "rpc") return null; // an RPC's rows are not a table's columns
      cur = cur.expression.expression;
    } else if (ts.isPropertyAccessExpression(cur) || ts.isNonNullExpression(cur) || ts.isParenthesizedExpression(cur) || ts.isAwaitExpression(cur)) cur = cur.expression;
    else return null;
  }
  return null;
}

const tables = await catalogue();

for (const [file, { sf }] of parsed) {
  const rel = relative(root, file).replace(/\\/g, "/");
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      if (method === "select" || FILTERS.has(method) || WRITES.has(method)) {
        const table = tableOfChain(node.expression.expression, file);
        const line = sf.getLineAndCharacterOfPosition(node.expression.name.getStart()).line + 1;
        const where = `${rel}:${line}`;
        if (typeof table === "string") {
          const cols = tables.get(table);
          if (!cols) {
            // storage buckets (`supabase.storage.from("bucket")`) land here too, so this is a note and not a fault
            if (method === "select") unread.push(`${where}: "${table}" is not a table or view in public (a storage bucket, or another schema)`);
          } else if (method === "select") {
            if (node.arguments.length === 0) { /* select() = everything */ }
            else {
              const list = stringOf(node.arguments[0], file);
              if (list === null) unread.push(`${where}: ${table} select list is built at run time`);
              else { checkedLists++; checkSelect(list, table, cols, where, tables); }
            }
          } else if (FILTERS.has(method)) {
            const opts = node.arguments[node.arguments.length - 1];
            const foreign = opts && ts.isObjectLiteralExpression(opts) && opts.properties.some((p) => p.name && ["referencedTable", "foreignTable"].includes(p.name.getText(sf)));
            const a = method === "match" ? null : stringOf(node.arguments[0], file);
            if (a !== null && !foreign && !a.includes(".") && !a.includes("(")) {
              const col = a.split("->")[0].split("::")[0].trim();
              checkedCols++;
              if (col && !cols.has(col)) problems.push(`${where}: ${table}.${col} does not exist (.${method})`);
            }
          } else if (WRITES.has(method)) {
            const arg = node.arguments[0];
            const objs = arg && ts.isObjectLiteralExpression(arg) ? [arg] : arg && ts.isArrayLiteralExpression(arg) ? arg.elements.filter(ts.isObjectLiteralExpression) : [];
            for (const o of objs) for (const p of o.properties) {
              if ((ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
                checkedCols++;
                if (!cols.has(p.name.text)) problems.push(`${where}: ${table}.${p.name.text} does not exist (.${method})`);
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

console.log(`Query columns, src/ against ${ref} (${envName}): ${checkedLists} select lists and ${checkedCols} column names read; ${unread.length} places could not be read.`);
if (verbose) for (const u of unread) console.log(`  not read: ${u}`);
if (problems.length) {
  console.log(`\nNOT CLEAN: ${problems.length} column${problems.length === 1 ? "" : "s"} named in src/ that the database does not have:`);
  for (const p of problems) console.log(`  ${p}`);
  process.exit(1);
}
console.log("Every column it could read exists. Not read: run-time lists, rpc results, .or() strings (see the header).");
