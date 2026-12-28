// exit-ok: stop() exits only before any request is open
// How often the receipt search is right with the answer hidden (#rcsim t3 step 1). READ ONLY: it writes nothing to the database.
//   node scripts/test-receipt-search.mjs --pick <n> --out <file>          a worklist of bill receipts spread across suppliers
//   node scripts/test-receipt-search.mjs --fetch <file> --dir <folder>    download those receipts from the shelter's Drive, numbered
//   node scripts/test-receipt-search.mjs --run <file> [--queries <json>]  score suggestFromReceipt() on the listed receipts
//   add --env production for the live database. Prints COUNTS only: no receipt text and no supplier name.
// --queries takes [{attachment_id, text, phones, shop_names}] to ask with instead of the saved text (step 2: another model's reading).
// The worklist, images and texts stay OUTSIDE the repository, which is public.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { register } from "node:module";
import { fileURLToPath } from "node:url";
import { loadEnv, parseEnvArg, projectRef as refOf } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { scriptShelterId, scriptShelterHeaders, requireShelter } from "./lib/shelter-env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { SALARY } from "./lib/receipt-text.mjs";
import { pickSpread, score } from "./lib/receipt-test.mjs";

const { name: envName, rest: argv } = parseEnvArg(process.argv.slice(2));
const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
const stop = (m) => { console.error(m); process.exit(2); };
const lit = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const MAIN_CHECKOUT = "C:/Development/Animal_Shelter_App/";
const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outsideRepo = (f) => {
  const rel = path.relative(REPO, path.resolve(f));
  if (!rel.startsWith("..") && !path.isAbsolute(rel) && !rel.startsWith(`.local${path.sep}`)) stop("That path is inside the repository, which is public.");
  return f;
};

const env = loadEnv(envName, fs.existsSync(`.env.deploy.${envName}`) ? "" : MAIN_CHECKOUT);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(wrong);
if (!env.SUPABASE_ACCESS_TOKEN) stop("SUPABASE_ACCESS_TOKEN is required.");
await requireShelter(env, envName);
const shelterId = scriptShelterId(env, envName);
if (!shelterId) stop("No shelter is set for this environment.");
const headers = JSON.stringify(scriptShelterHeaders(env, envName));
async function query(statement) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${refOf(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: `set request.headers = ${lit(headers)}; ${statement}` }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error((() => { try { return JSON.parse(text).message; } catch { return text; } })());
  return text ? JSON.parse(text) : [];
}

if (arg("--pick")) await pick(Number(arg("--pick")), outsideRepo(arg("--out") ?? stop("--out <file>")));
else if (arg("--fetch")) await download(outsideRepo(arg("--fetch")), outsideRepo(arg("--dir") ?? stop("--dir <folder>")));
else if (arg("--run")) await run(outsideRepo(arg("--run")));
else stop("--pick <n> --out <file>, --fetch <file> --dir <folder>, or --run <file>.");
await exitWith(0);

async function pick(n, out) {
  // One receipt per bill; the same exclusions as load-receipt-texts.mjs. File names are left out: they can name the supplier.
  const rows = await query(`select distinct on (b.id) a.id as attachment_id, a.drive_file_id, b.id as bill_id, b.supplier_id
    from public.attachments a join public.bills b on b.id = a.owner_id and b.shelter_id = a.shelter_id
    left join public.suppliers s on s.id = b.supplier_id
    where a.shelter_id = ${lit(shelterId)} and a.owner_type::text = 'bill' and a.purpose = 'bill' and b.voided_at is null
      and b.supplier_id is not null and a.drive_file_id is not null
      and not (concat_ws(' ', a.file_name, b.note, s.name, (select string_agg(l.description, ' ') from public.bill_lines l where l.bill_id = b.id))
               ~* '(\\msalar(y|ies)\\M|\\mpayroll\\M|pay ?slip|wage ?slip|เงินเดือน)')
    order by b.id, a.uploaded_at, a.id;`);
  const picked = pickSpread(rows, n, (id) => createHash("md5").update(id).digest("hex"));
  fs.writeFileSync(out, JSON.stringify(picked, null, 2));
  console.log(JSON.stringify({ env: envName, bills: rows.length, suppliers: new Set(rows.map((r) => r.supplier_id)).size, picked: picked.length, pickedSuppliers: new Set(picked.map((r) => r.supplier_id)).size }));
}

async function download(file, dir) {
  const { shelterDriveAccount, driveOn } = await import("./lib/shelter-drive.mjs");
  const drive = driveOn(await shelterDriveAccount({ env, query, shelterId }));
  const { default: sharp } = await import("sharp");
  fs.mkdirSync(dir, { recursive: true });
  const list = JSON.parse(fs.readFileSync(file, "utf8"));
  const failed = [];
  for (const [i, r] of list.entries()) {
    const stem = path.join(dir, String(i + 1).padStart(3, "0"));
    if (fs.existsSync(`${stem}.jpg`) || fs.existsSync(`${stem}.pdf`)) continue;
    try {
      const bytes = await drive.bytes(`/files/${encodeURIComponent(r.drive_file_id)}?alt=media`);
      if (bytes.subarray(0, 4).toString() === "%PDF") fs.writeFileSync(`${stem}.pdf`, bytes);
      else await sharp(bytes).rotate().resize({ width: 900, height: 1300, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toFile(`${stem}.jpg`);
    } catch (e) {
      failed.push({ n: i + 1, why: String(e.message).slice(0, 120) });
    }
  }
  // The same photo can sit on two bills: its hash goes into the worklist so the test leaves every copy out.
  for (const [i, r] of list.entries()) {
    const f = [".jpg", ".pdf"].map((x) => path.join(dir, String(i + 1).padStart(3, "0") + x)).find((p) => fs.existsSync(p));
    if (f) r.md5 = createHash("md5").update(fs.readFileSync(f)).digest("hex");
  }
  fs.writeFileSync(file, JSON.stringify(list, null, 2));
  console.log(JSON.stringify({ env: envName, listed: list.length, failed }));
}

async function run(file) {
  register("./test-support/resolve-hooks.mjs", import.meta.url);
  const { suggestFromReceipt } = await import("../src/lib/bills/suggest-from-receipt.ts");
  const list = JSON.parse(fs.readFileSync(file, "utf8"));
  const texts = await query(`select shelter_id, attachment_id, receipt_text, phones, shop_names, jsonb_build_object('owner_id', a.owner_id) as attachments
    from (select t.*, a.owner_id from public.attachment_texts t join public.attachments a on a.id = t.attachment_id where t.shelter_id = ${lit(shelterId)} order by t.id) a;`);
  const bills = await query(`select b.id, b.supplier_id, b.bill_date::text as bill_date, jsonb_build_object('name', s.name) as suppliers,
      coalesce((select jsonb_agg(jsonb_build_object('kind_id', l.kind_id, 'amount', l.amount)) from public.bill_lines l where l.bill_id = b.id), '[]'::jsonb) as bill_lines
    from public.bills b join public.suppliers s on s.id = b.supplier_id where b.shelter_id = ${lit(shelterId)} and b.voided_at is null order by b.id;`);
  // The app's own function, given the same rows through a stand-in client instead of a login.
  const table = { attachment_texts: texts, bills };
  const client = {
    from: (t) => { const q = { select: () => q, order: () => q, not: () => q, is: () => q, range: async (a, b) => ({ data: table[t].slice(a, b + 1), error: null }) }; return q; },
    rpc: async () => ({ data: shelterId, error: null }),
  };
  const asked = arg("--queries") ? new Map(JSON.parse(fs.readFileSync(outsideRepo(arg("--queries")), "utf8").replace(/^\uFEFF/, "")).map((q) => [q.attachment_id, { receipt_text: q.text, phones: q.phones ?? [], shop_names: q.shop_names ?? [] }])) : null;
  const input = { list, texts, bills, asked, suggest: (query, opts) => suggestFromReceipt(client, query, opts) };
  console.log(JSON.stringify({ env: envName, saved: texts.length, ...(await score(input)), onePerSupplier: (await score({ ...input, onePerSupplier: true })).groups }, null, 2));
}
