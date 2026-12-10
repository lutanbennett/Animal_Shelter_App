// Credential-free structural lint for supabase/migrations/*.sql (#mdryr).
// Reads files only; never connects to a database.
// Catches: an unterminated dollar-quoted body ($; for $$;), an unterminated '...' string,
// "..." identifier or /* */ comment, and a stray "$" outside any quote.
// Does NOT catch: wrong keywords, missing columns/tables, type errors, bad grants, anything
// that needs Postgres to resolve. A pass means "tokenises cleanly", not "applies".
// Usage: node scripts/check-migration-sql.mjs [file ...]   (default: every migration)
import fs from "node:fs";
import path from "node:path";

export function lint(sql) {
  const problems = [];
  const lineAt = (i) => sql.slice(0, i).split("\n").length;
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i], d = sql[i + 1];
    if (c === "-" && d === "-") { while (i < n && sql[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") {
      const start = i; let depth = 1; i += 2;
      while (i < n && depth) {
        if (sql[i] === "/" && sql[i + 1] === "*") { depth++; i += 2; }
        else if (sql[i] === "*" && sql[i + 1] === "/") { depth--; i += 2; }
        else i++;
      }
      if (depth) problems.push({ line: lineAt(start), msg: "unterminated /* comment" });
      continue;
    }
    if (c === "'" || c === '"') {
      const esc = c === "'" && /[eE]/.test(sql[i - 1] || "") && !/[A-Za-z0-9_]/.test(sql[i - 2] || "");
      const start = i; i++; let closed = false;
      while (i < n) {
        if (esc && sql[i] === "\\") { i += 2; continue; }
        if (sql[i] === c) { if (sql[i + 1] === c) { i += 2; continue; } closed = true; i++; break; }
        i++;
      }
      if (!closed) problems.push({ line: lineAt(start), msg: `unterminated ${c === "'" ? "string" : "quoted identifier"}` });
      continue;
    }
    if (c === "$") {
      const m = /^\$([A-Za-z_\u0080-￿][A-Za-z0-9_\u0080-￿]*)?\$/.exec(sql.slice(i, i + 80));
      if (m) {
        const tag = m[0], start = i, end = sql.indexOf(tag, i + tag.length);
        if (end < 0) { problems.push({ line: lineAt(start), msg: `dollar-quote ${tag} opened here is never closed (a "$;" typed for "${tag};"?)` }); break; }
        i = end + tag.length; continue;
      }
      if (/[0-9]/.test(d || "")) { i++; continue; } // $1 parameter
      problems.push({ line: lineAt(i), msg: 'stray "$" outside any quote' });
    }
    i++;
  }
  return problems;
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\/g, "/")}` || process.argv[1]?.endsWith("check-migration-sql.mjs")) {
  const dir = "supabase/migrations";
  const files = process.argv.length > 2 ? process.argv.slice(2)
    : fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort().map((f) => path.join(dir, f));
  let bad = 0;
  for (const f of files) for (const p of lint(fs.readFileSync(f, "utf8"))) { bad++; console.log(`${f}:${p.line}: ${p.msg}`); }
  console.log(bad ? `NOT CLEAN: ${bad} problem(s) in ${files.length} file(s)` : `migration SQL tokenises cleanly (${files.length} files)`);
  process.exitCode = bad ? 1 : 0;
}
