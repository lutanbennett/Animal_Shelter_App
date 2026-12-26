#!/usr/bin/env node
// Re-files bill photos that were filed under their UPLOAD month (Bills/<yyyy>/<mm>) into the bill's own date folder (#bldat task 3).
//
//   node scripts/bills-refile-by-bill-date.mjs --env test [--shelter lanna]            (dry run: the default, changes nothing)
//   node scripts/bills-refile-by-bill-date.mjs --env test --apply
//
// WHICH FILES: attachments owned by a utility, general, maintenance or inbox bill whose Drive parent folder is named with two digits
// (the old upload-month shape) under Bills/<yyyy>/. A file already in Bills/<yyyy>/<yyyy-mm>, Bills/<yyyy> or Bills/Undated is left alone,
// so the script is re-runnable. WHERE TO: the same rule the app uses, billFolderPath() (a day or month -> <yyyy>/<yyyy-mm>, year only
// -> <yyyy>, unreadable -> Undated). It also sets attachments.date_taken to the bill's day (null unless the day is known).
// Production: this prints what it would do on a dry run (reads only). --apply on production needs a person at the keyboard.
import { createInterface } from "node:readline/promises";
import { loadEnv, projectRef } from "./lib/env.mjs";
import { exitWith } from "./lib/exit.mjs";
import { decryptSecret } from "../src/lib/google/drive-credentials-crypto.ts";
import { appEnvForSupabaseUrl } from "../src/lib/app-env.ts";
import { checkEnvironment } from "./lib/drive-move-guards.mjs";
import { planLoadedBillPhoto } from "./lib/bill-refile-plan.mjs";
// Copies of billFolderPath() and billAttachmentDate() in src/lib/bills/date-precision.ts (that file imports through the @ alias, which plain node cannot load). Keep in step.
const billFolderPath = (c) => c.date_precision === "day" && c.bill_date ? [c.bill_date.slice(0, 4), c.bill_date.slice(0, 7)] : c.date_precision === "month" && c.bill_period ? [c.bill_period.slice(0, 4), c.bill_period.slice(0, 7)] : c.date_precision === "year" && c.bill_period ? [c.bill_period.slice(0, 4)] : ["Undated"];
const billAttachmentDate = (c) => (c.date_precision === "day" ? c.bill_date : null);

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : d; };
const APPLY = argv.includes("--apply");
const envName = arg("--env", "test");
const SHELTER = arg("--shelter", "lanna");
const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;
// owner_type -> table, and whether it carries date precision (0511). The old bill tables went in 0551.
const OWNERS = { bill_inbox: ["bills_inbox", false] };

async function main() {
  const env = loadEnv(envName);
  const appEnv = appEnvForSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const envErr = checkEnvironment(envName, appEnv, projectRef(env));
  if (envErr) throw new Error(envErr);
  if (envName === "production" && APPLY && !process.stdin.isTTY) throw new Error("A production write needs a person at the keyboard. Nothing was done.");
  const ref = projectRef(env);
  const q = async (sql) => {
    const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, { method: "POST", headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: sql }) });
    const t = await r.text();
    if (!r.ok) throw new Error(`database: ${t.slice(0, 300)}`);
    return t ? JSON.parse(t) : [];
  };
  const [s] = await q(`select s.id, s.drive_root_folder_id, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc from shelters s left join shelter_drive_credentials c on c.shelter_id = s.id where s.key = ${lit(SHELTER)}`);
  if (!s) throw new Error(`No shelter with key ${SHELTER}.`);
  const creds = s.refresh_token_enc && env.DRIVE_CREDENTIALS_KEY
    ? { id: s.oauth_client_id, secret: await decryptSecret(s.oauth_client_secret_enc, env.DRIVE_CREDENTIALS_KEY), refresh: await decryptSecret(s.refresh_token_enc, env.DRIVE_CREDENTIALS_KEY) }
    : { id: env.GOOGLE_OAUTH_CLIENT_ID, secret: env.GOOGLE_OAUTH_CLIENT_SECRET, refresh: env.GOOGLE_OAUTH_REFRESH_TOKEN };
  const root = s.drive_root_folder_id || env.GOOGLE_DRIVE_ROOT_FOLDER_ID;
  if (!creds.refresh || !root) throw new Error("No Drive credentials or root folder for this shelter/env.");
  const tr = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: creds.id, client_secret: creds.secret, refresh_token: creds.refresh, grant_type: "refresh_token" }) });
  const token = (await tr.json()).access_token;
  if (!token) throw new Error("Drive token refresh failed.");
  const drive = async (path, init = {}) => {
    const r = await fetch(`${API}${path}`, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
    if (!r.ok) throw new Error(`Drive ${init.method ?? "GET"} ${path.replace(/\?.*/, "")} -> ${r.status} ${(await r.text()).slice(0, 160)}`);
    return r.json();
  };
  const folderCache = new Map();
  const findOrCreate = async (parent, name) => {
    const key = `${parent}/${name}`;
    if (folderCache.has(key)) return folderCache.get(key);
    const list = await drive(`/files?${new URLSearchParams({ q: `'${parent}' in parents and name = '${name.replace(/'/g, "\\'")}' and mimeType = '${FOLDER}' and trashed = false`, fields: "files(id)" })}`);
    let id = list.files?.[0]?.id;
    if (!id) id = (await drive("/files?fields=id", { method: "POST", body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) })).id;
    folderCache.set(key, id);
    return id;
  };

  console.log(`Environment: ${envName} (${appEnv}), shelter ${SHELTER}. ${APPLY ? "APPLY" : "DRY RUN: nothing is changed"}.`);
  let moved = 0, ok = 0, skipped = 0;
  for (const [ownerType, [table, precise]] of Object.entries(OWNERS)) {
    const cols = precise ? "o.bill_date, o.bill_period, o.date_precision" : "o.bill_date, null::date as bill_period, case when o.bill_date is null then 'none' else 'day' end as date_precision";
    const rows = await q(`select a.id, a.drive_file_id, ${cols} from attachments a join ${table} o on o.id = a.owner_id where a.owner_type = ${lit(ownerType)} and a.drive_file_id is not null`);
    for (const r of rows) {
      let f;
      try { f = await drive(`/files/${r.drive_file_id}?fields=id,name,parents`); } catch (e) { console.log(`  ${ownerType} ${r.id}: cannot read file (${e.message.slice(0, 80)})`); skipped++; continue; }
      const parent = f.parents?.[0];
      if (!parent) { skipped++; continue; }
      const p = await drive(`/files/${parent}?fields=id,name,parents`);
      if (!/^\d{2}$/.test(p.name)) { ok++; continue; } // not the old upload-month shape
      const y = p.parents?.[0] ? await drive(`/files/${p.parents[0]}?fields=id,name,parents`) : null;
      const b = y?.parents?.[0] ? await drive(`/files/${y.parents[0]}?fields=name`) : null;
      if (!y || !/^\d{4}$/.test(y.name) || b?.name !== "Bills") { ok++; continue; }
      if (!precise && !r.bill_date) { skipped++; continue; } // an inbox bill not yet dated is pending, not "unreadable": leave it where it is
      const cols3 = { bill_date: r.bill_date, bill_period: r.bill_period, date_precision: r.date_precision };
      const path = billFolderPath(cols3);
      console.log(`  ${ownerType} ${r.id}: Bills/${y.name}/${p.name} -> Bills/${path.join("/")}  (date_taken ${billAttachmentDate(cols3) ?? "null"})`);
      moved++;
      if (!APPLY) continue;
      let dest = await findOrCreate(await findOrCreate(root, "Finances"), "Bills"); // Finances/Bills since #drtre; BILLS_PATH in drive-folders.ts
      for (const seg of path) dest = await findOrCreate(dest, seg);
      await drive(`/files/${f.id}?addParents=${dest}&removeParents=${parent}&fields=id`, { method: "PATCH", body: "{}" });
      const day = billAttachmentDate(cols3);
      await q(`update attachments set date_taken = ${day ? lit(day) : "null"} where id = ${lit(r.id)}`);
    }
  }
  // LOADED BILLS (#bldat t7): owner_type bill, filed under Finances/Bills/<path>. Any current folder is compared with the one the date now asks for.
  const loaded = await q(`select a.id, a.drive_file_id, o.bill_date::text, o.bill_period::text, o.date_precision from attachments a join bills o on o.id = a.owner_id where a.owner_type = 'bill' and a.drive_file_id is not null and o.voided_at is null`);
  const tally = { move: 0, right: 0, skip: 0, unreadable: 0 };
  for (const r of loaded) {
    let f;
    try { f = await drive(`/files/${r.drive_file_id}?fields=id,name,parents`); } catch (e) { console.log(`  bill ${r.id}: cannot read file (${e.message.slice(0, 80)})`); tally.unreadable++; continue; }
    const parent = f.parents?.[0];
    const chain = [];
    let cur = parent;
    for (let i = 0; cur && i < 6; i++) { const d = await drive(`/files/${cur}?fields=id,name,parents`); if (d.name === "Bills") break; chain.unshift(d.name); cur = d.parents?.[0]; if (!cur) { chain.length = 0; chain.push("?outside Bills"); } }
    if (chain[0]?.startsWith("?")) { console.log(`  bill ${r.id}: not under a Bills folder: left alone`); tally.unreadable++; continue; }
    const plan = planLoadedBillPhoto(r, chain);
    tally[plan.action]++;
    if (plan.action === "right") { continue; }
    console.log(`  bill ${r.id}: Bills/${chain.join("/")} -> Bills/${plan.target.join("/")}  [${plan.action}: ${plan.why}]`);
    if (plan.action !== "move" || !APPLY) continue;
    let dest = await findOrCreate(await findOrCreate(root, "Finances"), "Bills");
    for (const seg of plan.target) dest = await findOrCreate(dest, seg);
    await drive(`/files/${f.id}?addParents=${dest}&removeParents=${parent}&fields=id`, { method: "PATCH", body: "{}" });
    const day = r.date_precision === "day" ? r.bill_date : null;
    await q(`update attachments set date_taken = ${day ? lit(day) : "null"} where id = ${lit(r.id)}`);
  }
  console.log(`Loaded bills: ${APPLY ? "moved" : "would move"} ${tally.move}; right already ${tally.right}; undated, left ${tally.skip}; unreadable ${tally.unreadable}.`);
  console.log(`${APPLY ? "Moved" : "Would move"} ${moved}; already in place ${ok}; unreadable/skipped ${skipped}.`);
  return 0;
}
main().then((c) => exitWith(c), (e) => { console.error(e.message); return exitWith(1); });
