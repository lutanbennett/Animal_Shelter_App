// exit-ok: stop() exits only before any request is open
// What each loaded receipt says (#rcsim t1): the store is attachment_texts (0649).
//   node scripts/load-receipt-texts.mjs --list <n> --out <file>              the next n bill receipts not yet read (a worklist to read from)
//   node scripts/load-receipt-texts.mjs --in <file> --model <name> [--apply] load what was read
//   add --env production for the live database. LOADING IS A DRY RUN without --apply. Prints COUNTS only: the text is never printed.
// The input is JSON: [{ "attachment_id", "type"?: "receipt"|"bank_slip"|"salary_slip", "text"?, "phones"?: [], "shop_names"?: [] }].
// Keep it and the worklist OUTSIDE the repository, which is public (the scratchpad, or the gitignored .local/ of the main checkout).
// Idempotent: one row per attachment; a value a person typed is never replaced (the database keeps it); a value left out is left as it was.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, scriptShelterHeaders, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { readEntry } from "./lib/receipt-text.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const apply = argv.includes("--apply");
const stop = (m) => { console.error(m); process.exit(2); };
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const list = (v) => (v === null ? "null" : `array[${v.map(lit).join(",")}]::text[]`);

const MAIN_CHECKOUT = "C:/Development/Animal_Shelter_App/";
const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outsideRepo = (f) => {
  const rel = path.relative(REPO, path.resolve(f));
  if (!rel.startsWith("..") && !path.isAbsolute(rel) && !rel.startsWith(`.local${path.sep}`)) stop("That file is inside the repository, which is public. Put it outside it or in .local/.");
  return f;
};

const listN = argv.includes("--list") ? Number(arg("--list")) : null;
if (listN === null && !arg("--in")) stop("--list <n> --out <file>, or --in <file> --model <name>.");
if (listN !== null && (!Number.isInteger(listN) || listN < 1 || !arg("--out"))) stop("--list <n> needs a whole number and --out <file>.");
if (listN === null && !arg("--model")) stop("--model <name> is required: which model read these.");

// A worktree has no .env.deploy.<env>: the main checkout's is used, as load-slip-matches.mjs does.
const env = loadEnv(envName, fs.existsSync(`.env.deploy.${envName}`) ? "" : MAIN_CHECKOUT);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const shelterId = scriptShelterId(env, envName);
if (!shelterId) stop("No shelter is set for this environment (DEV_SHELTER_ID, or SHELTER_ID).");
const headers = JSON.stringify(scriptShelterHeaders(env, envName));
const ref = refOf(env);
async function query(statement) {
  // The shelter header goes with every statement, as the app's own requests carry it.
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `set request.headers = ${lit(headers)}; ${statement}` }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error((() => { try { return JSON.parse(text).message; } catch { return text; } })());
  return text ? JSON.parse(text) : [];
}

// A bill's own receipt: never a payment slip (purpose), a voided bill, or anything a bill says is a salary.
const RECEIPTS = `public.attachments a join public.bills b on b.id = a.owner_id and b.shelter_id = a.shelter_id
  left join public.suppliers s on s.id = b.supplier_id
  where a.shelter_id = ${lit(shelterId)} and a.owner_type::text = 'bill' and a.purpose = 'bill' and b.voided_at is null
    and not (concat_ws(' ', a.file_name, b.note, s.name, (select string_agg(l.description, ' ') from public.bill_lines l where l.bill_id = b.id))
             ~* '(\\msalar(y|ies)\\M|\\mpayroll\\M|pay ?slip|wage ?slip|เงินเดือน)')`;

if (listN !== null) {
  const out = outsideRepo(arg("--out"));
  const rows = await query(`select a.id as attachment_id, a.drive_file_id, a.file_name from ${RECEIPTS}
    and not exists (select 1 from public.attachment_texts t where t.attachment_id = a.id)
    order by a.uploaded_at, a.id limit ${listN};`);
  fs.writeFileSync(out, JSON.stringify(rows, null, 2));
  console.log(JSON.stringify({ env: envName, listed: rows.length }));
  await exitWith(0);
} else {
  await load();
  await exitWith(0);
}

async function load() {
  const entries = JSON.parse(fs.readFileSync(outsideRepo(arg("--in")), "utf8").replace(/^\uFEFF/, ""));
  if (!Array.isArray(entries)) stop("The input must be a list.");
  const read = entries.map(readEntry);
  const errors = read.map((r, i) => (r.error ? `entry ${i + 1}: ${r.error}` : null)).filter(Boolean);
  if (errors.length) stop(`${errors.join("\n")}\nnothing written.`);
  const rows = read.filter((r) => r.row).map((r) => r.row);
  if (new Set(rows.map((r) => r.attachment_id)).size !== rows.length) stop("The same attachment is in the input twice; nothing written.");
  const skipped = read.reduce((a, r) => (r.skip ? { ...a, [r.skip]: (a[r.skip] ?? 0) + 1 } : a), {});
  const known = rows.length ? new Set((await query(`select a.id from ${RECEIPTS} and a.id in (${rows.map((r) => lit(r.attachment_id)).join(",")});`)).map((r) => r.id)) : new Set();
  const writable = rows.filter((r) => known.has(r.attachment_id));
  const counts = { env: envName, entries: entries.length, skipped, notABillReceipt: rows.length - writable.length, toWrite: writable.length };
  if (!apply) return console.log(JSON.stringify({ ...counts, note: "dry run: nothing written" }));

  let written = 0;
  for (const r of writable) {
    // An unchanged re-run updates no row, so read_at keeps the first reading's time.
    const done = await query(`insert into public.attachment_texts as t (shelter_id, attachment_id, receipt_text, phones, shop_names, read_by_model, read_at)
      values (${lit(shelterId)}, ${lit(r.attachment_id)}, ${lit(r.text)}, coalesce(${list(r.phones)}, '{}'), coalesce(${list(r.shop_names)}, '{}'), ${lit(arg("--model"))}, now())
      on conflict (attachment_id) do update set
        receipt_text = case when t.text_source = 'typed' then t.receipt_text else coalesce(${lit(r.text)}, t.receipt_text) end,
        phones = case when t.phones_source = 'typed' then t.phones else coalesce(${list(r.phones)}, t.phones) end,
        shop_names = case when t.shop_names_source = 'typed' then t.shop_names else coalesce(${list(r.shop_names)}, t.shop_names) end,
        read_by_model = excluded.read_by_model, read_at = excluded.read_at
      where (t.text_source <> 'typed' and coalesce(${lit(r.text)}, t.receipt_text) is distinct from t.receipt_text)
         or (t.phones_source <> 'typed' and coalesce(${list(r.phones)}, t.phones) is distinct from t.phones)
         or (t.shop_names_source <> 'typed' and coalesce(${list(r.shop_names)}, t.shop_names) is distinct from t.shop_names)
      returning 1 as x;`);
    written += done.length;
  }
  console.log(JSON.stringify({ ...counts, written, unchanged: writable.length - written }));
}
