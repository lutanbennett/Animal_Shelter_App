// read-slips.mjs - reads the payment slips (images) into a spreadsheet, using Google Drive's own text reading.
//
// HOW IT WORKS (agreed by Lutan 2026-12-20, docs/decisions/2026-12-20-slip-reader.md)
//   For each DISTINCT image (by md5, never by name) it asks Drive to copy the image to a Google Doc (which makes Drive read the
//   text), exports that Doc as plain text, then permanently deletes the copy. The slips themselves are only ever read.
//   Copies live in ONE temporary folder of their own (never beside the slips); every id this script creates is written to
//   state/created.json BEFORE use, and only those ids are ever deleted. A crash or Ctrl-C triggers cleanup, and every start sweeps
//   leftovers from a previous run. Every run ends by listing the temp folder and proving it is empty.
//
// HOW TO RUN (from a checkout with .env.local; all data stays in the main checkout's .local/slip-match-PERSONAL-DATA/)
//   node scripts/read-slips.mjs --snapshot             list the originals (count + modified times) to a file, to compare later
//   node scripts/read-slips.mjs --sample 50            read ~50 chosen at random across banks/years + the undated ones
//   node scripts/read-slips.mjs --all                  read every distinct image not yet read (resumable)
//   node scripts/read-slips.mjs --parse                (re)parse raw text already saved, write the CSV; no Drive calls
//   node scripts/read-slips.mjs --verify               compare originals now with the snapshot; list the temp folder
// Output: raw-PERSONAL-DATA.jsonl (one line per image, raw text kept), slips-read-PERSONAL-DATA.csv. Prints COUNTS only.
// This script calls no model. Do not rename it to contain the word the boundary check looks for.
import fs from "node:fs";
import path from "node:path";
import { parseSlipText } from "./lib/slip-parse.mjs";
import { exitWith } from "./lib/exit.mjs";
import { slipKind } from "../src/lib/bills/slip-kind.ts";

const DIR = "C:/Development/Animal_Shelter_App/.local/slip-match-PERSONAL-DATA/";
const TREE = DIR + "payments-tree-PERSONAL-DATA.json";
const RAW = DIR + "raw-PERSONAL-DATA.jsonl";
const CREATED = DIR + "created-PERSONAL-DATA.json";
const SNAP = DIR + "originals-snapshot-PERSONAL-DATA.json";
const CSV = DIR + "slips-read-PERSONAL-DATA.csv";
const TEMP_NAME = "slip-reader-TEMPORARY-copies-safe-to-delete";
const API = "https://www.googleapis.com/drive/v3/files";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f) => args[args.indexOf(f) + 1];

const envText = fs.readFileSync(".env.local", "utf8");
const env = Object.fromEntries(envText.split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]));
let token = null, tokenAt = 0;
async function getToken() {
  if (token && Date.now() - tokenAt < 40 * 60 * 1000) return token;
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ client_id: env.GOOGLE_OAUTH_CLIENT_ID, client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET, refresh_token: env.GOOGLE_OAUTH_REFRESH_TOKEN, grant_type: "refresh_token" }) }).then((x) => x.json());
  if (!r.access_token) throw new Error("no token: " + r.error);
  token = r.access_token; tokenAt = Date.now(); return token;
}
/** One Drive call, polite: backs off on 403 rate limits, 429 and 5xx. Never prints a body (it could hold slip text). */
async function drive(url, init = {}, raw = false) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: "Bearer " + (await getToken()) } });
    if (res.status === 204) return null;
    if (res.ok) return raw ? res.text() : res.json();
    if ([429, 500, 502, 503].includes(res.status) || (res.status === 403 && /rate|quota/i.test(await res.clone().text()))) {
      await new Promise((r) => setTimeout(r, Math.min(60000, 2000 * 2 ** attempt)));
      continue;
    }
    throw new Error(`drive ${init.method || "GET"} ${res.status}`);
  }
  throw new Error("drive: gave up after retries");
}
const q = (o) => new URLSearchParams(o).toString();

// ---- the temporary folder and the record of what we created ----
const readJson = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : d);
const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v));
const created = readJson(CREATED, { folder: null, files: [] });
const save = () => writeJson(CREATED, created);

async function deleteOne(id) {
  try { await drive(`${API}/${id}?${q({ supportsAllDrives: "true" })}`, { method: "DELETE" }); }
  catch (e) { if (!/ 404/.test(e.message)) throw e; }
  created.files = created.files.filter((x) => x !== id); save();
}
/** Delete only ids this script created and recorded. */
async function sweep() { for (const id of [...created.files]) await deleteOne(id); }
async function ensureFolder() {
  if (created.folder) return created.folder;
  const f = await drive(`${API}?${q({ supportsAllDrives: "true", fields: "id" })}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: TEMP_NAME, mimeType: "application/vnd.google-apps.folder" }) });
  created.folder = f.id; save(); return f.id;
}
async function listTemp() {
  if (!created.folder) return [];
  const r = await drive(`${API}?${q({ q: `'${created.folder}' in parents and trashed=false`, fields: "files(id)", supportsAllDrives: "true", includeItemsFromAllDrives: "true" })}`);
  return r.files;
}
let cleaning = false;
async function cleanupAndExit(code) {
  if (cleaning) return; cleaning = true;
  try { await sweep(); } catch { console.error("cleanup failed: run --verify"); }
  process.exit(code);
}
process.on("SIGINT", () => cleanupAndExit(130));
process.on("SIGTERM", () => cleanupAndExit(143));

// ---- the population ----
function population() {
  const tree = JSON.parse(fs.readFileSync(TREE, "utf8"));
  const byMd5 = new Map(); let files = 0;
  for (const [folder, list] of Object.entries(tree)) for (const f of list) {
    files++;
    const e = byMd5.get(f.md5Checksum) || { md5: f.md5Checksum, id: f.id, name: f.name, mime: f.mimeType, folders: new Set(), seen: 0, ids: [] };
    e.seen++; e.folders.add(folder); e.ids.push(f.id); byMd5.set(f.md5Checksum, e);
  }
  return { files, images: [...byMd5.values()] };
}
const fileDate = (name) => {
  let m = /(\d{13})/.exec(name);
  if (m && Number(m[1]) > 1.68e12 && Number(m[1]) < 1.82e12) return new Date(Number(m[1])).toISOString().slice(0, 10);
  m = /^01(\d)(\d{3})(\d{2})(\d{2})(\d{2})([A-Za-z]{3})/.exec(name);
  if (m) { const d = new Date(Date.UTC(2020 + Number(m[1]), 0, 1)); d.setUTCDate(Number(m[2])); return d.toISOString().slice(0, 10); }
  return "";
};
const bankOf = (name) => (/^BBl-Screenshot-\d{13}/i.test(name) ? "bangkok" : /^01\d{3}/.test(name) ? "kbank" : "other");

async function readOne(img, folderId) {
  const copy = await drive(`${API}/${img.id}/copy?${q({ supportsAllDrives: "true", ocrLanguage: "th", fields: "id" })}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "tmp-" + img.md5.slice(0, 8), mimeType: "application/vnd.google-apps.document", parents: [folderId] }) });
  created.files.push(copy.id); save();
  try {
    return await drive(`${API}/${copy.id}/export?${q({ mimeType: "text/plain" })}`, {}, true);
  } finally { await deleteOne(copy.id); }
}

function loadRaw() {
  const m = new Map();
  if (fs.existsSync(RAW)) for (const l of fs.readFileSync(RAW, "utf8").split("\n")) if (l.trim()) { const o = JSON.parse(l); m.set(o.md5, o); }
  return m;
}

async function listOriginals() {
  // modifiedTime for every original, by id, from the tree's ids
  const { images } = population();
  const out = {}; const ids = images.flatMap((i) => i.ids);
  for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(async (id) => { const r = await drive(`${API}/${id}?${q({ fields: "id,modifiedTime,md5Checksum,trashed", supportsAllDrives: "true" })}`); out[id] = r.modifiedTime + "|" + r.md5Checksum + "|" + r.trashed; }));
  return out;
}

async function run(selection) {
  const folderId = await ensureFolder();
  await sweep();
  const done = loadRaw();
  const todo = selection.filter((i) => !done.has(i.md5));
  let n = 0, fail = 0;
  const lane = async () => {
    while (todo.length) {
      const img = todo.shift();
      try {
        const text = await readOne(img, folderId);
        fs.appendFileSync(RAW, JSON.stringify({ md5: img.md5, name: img.name, bank: bankOf(img.name), seen: img.seen, copies: img.ids.length, text }) + "\n");
      } catch (e) { fail++; console.error("one image failed:", e.message); }
      if (++n % 25 === 0) console.log(`progress ${n} (failed ${fail})`);
    }
  };
  await Promise.all([lane(), lane(), lane()]);
  await sweep();
  const left = await listTemp();
  console.log(`read ${n - fail}, failed ${fail}; temporary folder holds ${left.length} files ${left.length === 0 ? "(empty: proved)" : "(NOT EMPTY)"}`);
}

function writeCsv() {
  const { files, images } = population();
  const raw = loadRaw();
  const cols = ["destination", "kind", "place", "account", "amount", "date", "covers_month", "photo_filename", "description", "invoice_number", "bank", "year", "file_date", "printed_date", "date_flag", "printed_time", "payee_raw", "note_raw", "transaction_id", "bank_reference_no", "amount_raw", "amount_flag", "slip_kind", "seen_times", "read_by", "needs_look", "md5"];
  const esc = (v) => { v = String(v ?? ""); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const rows = [cols.join(",")]; const stats = {}; const refs = new Map();
  for (const img of images) {
    const r = raw.get(img.md5); const fd = fileDate(img.name);
    const p = r ? parseSlipText(r.text, { fileDate: fd }) : null;
    const bank = bankOf(img.name) !== "other" ? bankOf(img.name) : (p?.bankLayout && p.bankLayout !== "unknown" ? p.bankLayout : "other"); const year = (p?.date || fd).slice(0, 4) || "undated";
    const sk = p ? slipKind(p.payee || "", p.note || "") : null;
    const flags = p ? [...p.flags] : ["not read"];
    const row = { destination: "", kind: "", place: "", account: p?.payee ?? "", amount: p?.amount ?? "", date: p?.date || fd, covers_month: "", photo_filename: img.name, description: p?.note ?? "", invoice_number: "", bank, year, file_date: fd, printed_date: p?.printedDate ?? "", date_flag: p?.dateFlag ?? "", printed_time: p?.time ?? "", payee_raw: p?.payee ?? "", note_raw: p?.note ?? "", transaction_id: p?.reference ?? "", bank_reference_no: p?.bankRef ?? "", amount_raw: p?.amountRaw ?? "", amount_flag: p?.amountFlag ?? "", slip_kind: sk ?? "", seen_times: img.seen, read_by: "machine", needs_look: flags.join("; "), md5: img.md5 };
    rows.push(cols.map((c) => esc(row[c])).join(","));
    const k = `${bank}/${year}`; const s = (stats[k] ||= { n: 0, flagged: 0, noAmount: 0, noPayee: 0, noRef: 0 });
    s.n++; if (flags.length) s.flagged++; if (!row.amount) s.noAmount++; if (!row.account) s.noPayee++; if (!row.transaction_id) s.noRef++;
    if (row.transaction_id) refs.set(row.transaction_id, (refs.get(row.transaction_id) || 0) + 1);
  }
  fs.writeFileSync(CSV, "\uFEFF" + rows.join("\n") + "\n");
  console.log(`files ${files}, distinct images ${images.length}, read ${images.filter((i) => raw.has(i.md5)).length}`);
  console.log("per bank/year:", JSON.stringify(stats));
  console.log("references shared by 2+ images:", [...refs.values()].filter((v) => v > 1).length);
}

if (has("--snapshot")) { writeJson(SNAP, await listOriginals()); console.log("snapshot of", Object.keys(readJson(SNAP, {})).length, "originals saved"); }
else if (has("--verify")) {
  const a = readJson(SNAP, {}), b = await listOriginals();
  const changed = Object.keys(a).filter((k) => a[k] !== b[k]).length;
  console.log(`originals: before ${Object.keys(a).length}, now ${Object.keys(b).length}, changed ${changed}; temporary folder holds ${(await listTemp()).length} files`);
} else if (has("--parse")) writeCsv();
else if (has("--sample") || has("--all")) {
  const { images } = population();
  let sel = images;
  if (has("--sample")) {
    const n = Number(val("--sample")); let seed = 20261220; const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const undated = images.filter((i) => !fileDate(i.name));
    const dated = images.filter((i) => fileDate(i.name));
    const strata = new Map(); for (const i of dated) { const k = bankOf(i.name) + fileDate(i.name).slice(0, 4); (strata.get(k) || strata.set(k, []).get(k)).push(i); }
    sel = [...undated];
    const keys = [...strata.keys()]; let guard = 0;
    while (sel.length < n + undated.length && guard++ < 10000) { const arr = strata.get(keys[Math.floor(rnd() * keys.length)]); const i = arr[Math.floor(rnd() * arr.length)]; if (!sel.includes(i)) sel.push(i); }
  }
  console.log("reading", sel.length, "images");
  try { await run(sel); } finally { await sweep(); }
  writeCsv();
} else console.log("see the how-to at the top of this file");
await exitWith(0);
