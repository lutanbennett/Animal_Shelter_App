// Inventory of, and guard against, code that assumes there are exactly two languages (#mulng).
//
//   node scripts/check-two-languages.mjs           # gate: fail on a NEW assumption (CI)
//   node scripts/check-two-languages.mjs --write   # re-record the baseline and rewrite docs/two-language-assumptions.md
//
// Kinds: pair (a `_th` / `th` column in the schema), code (reads or chooses Thai), form (a second input for Thai),
// incidental (comment, test, URL, Thai-script handling that a third language would not touch).
// The baseline is today's count per file, not zero: a check that fails on the state it was written in gets ignored.
// It reads src/ and worker/ line by line, so it is a tripwire and not a parser. What it cannot see: an `else` branch that
// silently means English, SQL function bodies, and a new pair named some other way than `_th` / `Th` / `th`.

import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { load } from "./check-translations-unlisted.mjs";

const BASELINE = "docs/two-language-baseline.json";
const REPORT = "docs/two-language-assumptions.md";

const HIT = /_th\b|["']th["'`]|[a-z]Th\b|\bth\??:|\.th\b|thai_?[Nn]ame\b|["']th[-_]TH["']|\/th(?=[/$"'`])|`th:/;
// 0172 renames this table through format(), which no scan of the SQL text can follow.
const RENAMED = { "vets.name_th": "clinics.name_th" };
const FIELD = /<(input|textarea|select|Field|TextField)\b/;

/** Drop comments, keeping line numbers. `//` counts as a comment only at the start or after a space, so URLs survive. */
function uncomment(lines) {
  let open = false;
  return lines.map((line) => {
    let out = "";
    for (let i = 0; i < line.length; i++) {
      if (open) {
        if (line.startsWith("*/", i)) { open = false; i++; }
      } else if (line.startsWith("/*", i)) { open = true; i++; }
      else if (line.startsWith("//", i) && (i === 0 || /\s/.test(line[i - 1]))) break;
      else out += line[i];
    }
    return out;
  });
}

/** Every matching line of one file as { line, kind, shape, text }. */
export function classify(path, source) {
  const raw = source.split(/\r?\n/);
  const code = uncomment(raw);
  const out = [];
  raw.forEach((text, i) => {
    if (!HIT.test(text)) return;
    const c = code[i];
    let kind = "code";
    let shape = null;
    if (/\.test\.[cm]?[jt]sx?$/.test(path)) [kind, shape] = ["incidental", "test"];
    else if (!HIT.test(c)) [kind, shape] = ["incidental", "comment"];
    else if (/\.co\.th|Intl\.Segmenter\(/.test(c)) [kind, shape] = ["incidental", "Thai script or domain"];
    else {
      // A JSX field often spreads over lines: look back to the nearest tag opener.
      let opener = "";
      for (let j = i; j >= Math.max(0, i - 8) && !opener; j--) opener = code[j].match(/<[A-Za-z][\w.]*/g)?.at(-1) ?? "";
      const inField = FIELD.test(opener) && /lang=["']th["']|(value|name|defaultValue)=\{?[^\n]*(Th\b|_th\b|\.th\b|th:)/.test(c);
      if (inField || /name=(["']\w*(Th|_th)["']|\{`th:)/.test(c)) kind = "form";
      shape = kind === "form" ? "Thai input"
        : /[!=]==? *["']th["']|["']th["'] *[!=]==?/.test(c) ? "binary choice"
        : /_th\b|[a-z]Th\b|thai_?[Nn]ame\b|\.th\b/.test(c) ? "reads or writes a Thai field"
        : "two-language type, list or literal";
    }
    out.push({ line: i + 1, kind, shape, text: text.trim() });
  });
  return out;
}

/** Every `table.column` ending _th that the migrations leave behind. Per statement, so one ALTER adding several columns
 * counts each (check-translations-unlisted.mjs reads only the first, so it is not reused here), and renames follow. */
export function thaiColumns(files) {
  const set = new Set();
  for (const { sql } of files)
    for (const statement of sql.replace(/--.*/g, "").split(";")) {
      const alter = statement.match(/\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(?:public\.)?(\w+)/i);
      const create = statement.match(/\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/i);
      if (create) for (const m of statement.matchAll(/[(,]\s*(\w+_th)\s+(?:text|varchar)\b/gi)) set.add(`${create[1]}.${m[1]}`);
      if (!alter) continue;
      const table = alter[1];
      for (const m of statement.matchAll(/\badd\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?(\w+_th)\b/gi)) set.add(`${table}.${m[1]}`);
      for (const m of statement.matchAll(/\bdrop\s+column\s+(?:if\s+exists\s+)?(\w+_th)\b/gi)) set.delete(`${table}.${m[1]}`);
      const renamed = statement.match(/\brename\s+to\s+(\w+)/i)?.[1];
      if (renamed)
        for (const key of [...set].filter((k) => k.startsWith(`${table}.`))) {
          set.delete(key);
          set.add(`${renamed}.${key.split(".")[1]}`);
        }
    }
  return [...set].map((c) => RENAMED[c] ?? c);
}

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (n === "node_modules" || n === "dictionaries") continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(n)) out.push(p);
  }
  return out;
}

export function inventory(root = process.cwd()) {
  const hits = [];
  for (const dir of ["src", "worker"])
    for (const f of walk(join(root, dir))) {
      const path = relative(root, f).split(sep).join("/");
      for (const h of classify(path, readFileSync(f, "utf8"))) hits.push({ path, ...h });
    }
  const columns = thaiColumns(load(join(root, "supabase/migrations")));
  // The one pair not named `_th`: platform_content.th (0441).
  columns.push("platform_content.th");
  const files = {};
  for (const h of hits) if (h.kind !== "incidental") files[h.path] = (files[h.path] ?? 0) + 1;
  return { hits, columns: columns.sort(), files: Object.fromEntries(Object.entries(files).sort()) };
}

/** What is new against the baseline. A fall is never a failure. */
export function compare(baseline, now) {
  const problems = [];
  for (const c of now.columns) if (!baseline.columns.includes(c)) problems.push(`new Thai column: ${c}`);
  for (const [f, n] of Object.entries(now.files))
    if (n > (baseline.files[f] ?? 0)) problems.push(`${f}: ${n} two-language lines, baseline ${baseline.files[f] ?? 0}`);
  return problems;
}

function report({ hits, columns }) {
  const count = (list, key) => {
    const m = new Map();
    for (const x of list) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const quoted = hits.filter((h) => /"th"/.test(h.text));
  const table = (head, rows) => [`| ${head} | lines |`, "|---|---|", ...rows.map(([k, n]) => `| ${k} | ${n} |`), ""];
  const out = [
    "# Where the app assumes two languages (`#mulng`)",
    "",
    "Generated by `node scripts/check-two-languages.mjs --write`; do not edit by hand. Dictionaries are left out.",
    "Recommendation: `docs/decisions/2026-12-08-two-language-assumptions.md`.",
    "",
    "## By kind",
    "",
    ...table("kind", [["pair (schema columns, not lines)", columns.length], ...count(hits, (h) => h.kind)]),
    "## By shape",
    "",
    ...table("kind: shape", count(hits, (h) => `${h.kind}: ${h.shape}`)),
    `## The lines holding \`"th"\` (${quoted.length}, tests included)`,
    "",
    ...table("kind", count(quoted, (h) => h.kind)),
    `## Column pairs (${columns.length})`,
    "",
    ...columns.map((c) => `- \`${c}\``),
    "",
    "`residents.thai_name` is a second name rather than a translation (0056) and is not counted as a pair, though its readers are listed below.",
    "",
  ];
  for (const kind of ["form", "code"]) {
    out.push(`## ${kind === "form" ? "Forms with a Thai field" : "Code that reads or chooses Thai"}`, "");
    for (const [path] of count(hits.filter((h) => h.kind === kind), (h) => h.path)) {
      const lines = hits.filter((h) => h.path === path && h.kind === kind);
      out.push(`- \`${path}\` (${lines.length}): ${[...new Set(lines.map((h) => h.shape))].join(", ")}; lines ${lines.map((h) => h.line).join(", ")}`);
    }
    out.push("");
  }
  return out.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = inventory();
  if (!now.hits.length || !now.columns.length) {
    console.error("two-languages: found nothing at all - the scan is broken, not clean.");
    process.exit(1);
  }
  if (process.argv.includes("--write")) {
    writeFileSync(BASELINE, JSON.stringify({ columns: now.columns, files: now.files }, null, 1) + "\n");
    writeFileSync(REPORT, report(now));
    console.log(`two-languages: wrote ${BASELINE} and ${REPORT}`);
  } else {
    const baseline = JSON.parse(readFileSync(BASELINE, "utf8"));
    const problems = compare(baseline, now);
    if (problems.length) {
      console.error("two-languages: NEW code or schema that assumes there are two languages:");
      for (const p of problems) console.error(`   ${p}`);
      console.error(
        "Fix: put per-language text in `translations`, or read it through an existing helper (localizedField, residentLabel and the like),\n" +
          "and write no new `_th` column. If it is a moved line or unavoidable, re-record with --write and say why in the PR.\n" +
          "docs/decisions/2026-12-08-two-language-assumptions.md",
      );
      process.exit(1);
    }
    const total = (f) => Object.values(f).reduce((a, b) => a + b, 0);
    console.log(`two-languages: ok - nothing new (${total(now.files)} lines, baseline ${total(baseline.files)}; ${now.columns.length} columns).`);
  }
}
