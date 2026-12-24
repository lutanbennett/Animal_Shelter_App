// Reads every column name src/ hands to a Supabase query, without running anything. Shared by
// scripts/check-query-columns.mjs (against a live catalogue) and scripts/check-dropped-columns.test.mjs
// (against the migration files, in the test gate). docs/decisions/2026-12-23-string-column-lists-are-unchecked.md
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import ts from "typescript";

/**
 * Every column named in a `.from("<table>")` chain under <root>/src.
 * Returns { uses: [{ where, table, column, kind, embedded }], unread: [string], lists: number, malformed: [string] }.
 * `malformed` names each select list with an empty item (a stray comma): PostgREST refuses the whole read.
 * `embedded` is true when `table` was read from an embedded relation's name (`rel(cols)`), which may be a
 * foreign-key hint and not a table: the caller decides, knowing the tables.
 */
export function scanQueryColumns(root) {
  const srcDir = join(root, "src");
  const uses = [];
  const unread = [];
  const malformed = [];
  let lists = 0;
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
    return out.map((x) => x.trim());
  }

  /** True when a list, or one nested in it, has an empty item. Wholly blank is legal: `select("")`, `rel()`. */
  function hasEmptyItem(list) {
    if (!list.trim()) return false;
    return splitTop(list).some((item) => !item || (item.includes("(") && hasEmptyItem(item.slice(item.indexOf("(") + 1, item.lastIndexOf(")")))));
  }
  
  function readSelect(list, table, where, embedded) {
    for (const item of splitTop(list).filter(Boolean)) {
      const paren = item.indexOf("(");
      if (paren >= 0) {
        // an embedded relation: `alias:rel!hint(cols)`
        let head = item.slice(0, paren).trim();
        const inner = item.slice(paren + 1, item.lastIndexOf(")"));
        if (head.includes(":")) head = head.split(":").pop().trim();
        const relName = head.split("!")[0].trim();
        if (relName !== "count") readSelect(inner, relName, where, true);
        continue;
      }
      let col = item;
      if (/^[a-z_0-9]+:[^:]/i.test(col)) col = col.slice(col.indexOf(":") + 1);
      col = col.split("::")[0].split("->")[0].split(".")[0].trim();
      if (col === "*" || col === "" || col === "count") continue;
      uses.push({ where, table, column: col, kind: "select", embedded });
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
  
  
  for (const [file, { sf }] of parsed) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
        const method = node.expression.name.text;
        if (method === "select" || FILTERS.has(method) || WRITES.has(method)) {
          const table = tableOfChain(node.expression.expression, file);
          const line = sf.getLineAndCharacterOfPosition(node.expression.name.getStart()).line + 1;
          const where = `${rel}:${line}`;
          // every select, an rpc's rows included: the parser refuses the comma before it looks at any table
          if (method === "select" && node.arguments.length > 0 && hasEmptyItem(stringOf(node.arguments[0], file) ?? "")) malformed.push(where);
          if (typeof table === "string") {
            if (method === "select") {
              if (node.arguments.length > 0) {
                const list = stringOf(node.arguments[0], file);
                if (list === null) unread.push(`${where}: ${table} select list is built at run time`);
                else { lists++; readSelect(list, table, where, false); }
              }
            } else if (FILTERS.has(method)) {
              const opts = node.arguments[node.arguments.length - 1];
              const foreign = opts && ts.isObjectLiteralExpression(opts) && opts.properties.some((p) => p.name && ["referencedTable", "foreignTable"].includes(p.name.getText(sf)));
              const a = method === "match" ? null : stringOf(node.arguments[0], file);
              if (a !== null && !foreign && !a.includes(".") && !a.includes("(")) {
                const column = a.split("->")[0].split("::")[0].trim();
                if (column) uses.push({ where, table, column, kind: "." + method, embedded: false });
              }
            } else {
              const arg = node.arguments[0];
              const objs = arg && ts.isObjectLiteralExpression(arg) ? [arg] : arg && ts.isArrayLiteralExpression(arg) ? arg.elements.filter(ts.isObjectLiteralExpression) : [];
              for (const o of objs) for (const p of o.properties) {
                if ((ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
                  uses.push({ where, table, column: p.name.text, kind: "." + method, embedded: false });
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
  return { uses, unread, lists, malformed };
}
