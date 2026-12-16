#!/usr/bin/env node
// exit-ok: every process.exit precedes the first network call
// Move the old Drive folders into the agreed tree, and rename the files already there (#drtre t11, t13).
//
//   node scripts/drive-move-existing.mjs --env production --shelter lanna
//       DRY RUN (the default): reads Drive and the database and lists every move, rename and emptied folder.
//   ... --apply --confirm <the count the dry run printed>
//
// Moves and renames only: every file keeps its Drive id. The only thing that goes to Drive's bin is an EMPTY old folder.
// Re-runnable: a second run finds nothing to do, and finishes whatever a failed run left. The rules are planMoves() in
// scripts/lib/drive-move-existing.mjs; names come from src/lib/google/drive-names.ts.
// The account and root are the ones the APP serves (the database), not the env file's.
import { loadEnv, parseEnvArg, projectRef } from "./lib/env.mjs";
import { wrongDatabase } from "./lib/target-db.mjs";
import { exitWith } from "./lib/exit.mjs";
import { planMoves } from "./lib/drive-move-existing.mjs";

const { name: envName, rest: args } = parseEnvArg(process.argv.slice(2));
const value = (n) => { const i = args.indexOf(n); return i > -1 ? args[i + 1] : undefined; };
const apply = args.includes("--apply");
const shelterKey = value("--shelter") ?? "lanna";
const stop = (m) => { console.error(m); process.exit(2); };

const env = loadEnv(envName);
const wrong = wrongDatabase(envName, env.NEXT_PUBLIC_SUPABASE_URL);
if (wrong) stop(`Refusing: ${wrong}`);
if (!env.SUPABASE_ACCESS_TOKEN) stop(`SUPABASE_ACCESS_TOKEN is not set for --env ${envName}.`);

const API = "https://www.googleapis.com/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const lit = (v) => `'${String(v).replace(/'/g, "''")}'`;

async function query(statement, readOnly = true) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef(env)}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: statement, read_only: readOnly }),
  });
  if (!res.ok) throw new Error(`Database ${readOnly ? "read" : "write"} failed (HTTP ${res.status}): ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function driveAs(creds) {
  const tok = await (
    await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: creds.clientId, client_secret: creds.clientSecret, refresh_token: creds.refreshToken, grant_type: "refresh_token" }),
    })
  ).json();
  if (!tok.access_token) throw new Error(`Google token refresh failed: ${tok.error ?? "?"}`);
  return async (path, init = {}) => {
    const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" } });
    if (!res.ok) throw new Error(`Drive ${res.status} on ${init.method ?? "GET"} ${path.split("?")[0]}`);
    return res.json();
  };
}

/** The account and root the app serves for this shelter (the same decision as drive-sharing.mjs, #dvtwo). */
async function shelterDrive() {
  for (const k of ["DRIVE_CREDENTIALS_KEY", "GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN"]) if (env[k]) process.env[k] = env[k];
  (await import("node:module")).register("./test-support/resolve-hooks.mjs", import.meta.url);
  const { decideCredentials, decideRootFolder } = await import("../src/lib/google/shelter-drive-decide.ts");
  const row = (
    await query(`select s.id, s.drive_root_folder_id, s.uses_environment_google, c.oauth_client_id, c.oauth_client_secret_enc, c.refresh_token_enc, c.staged
      from public.shelters s left join public.shelter_drive_credentials c on c.shelter_id = s.id where s.key = ${lit(shelterKey)}`)
  )[0];
  if (!row) throw new Error(`No shelter keyed "${shelterKey}" on ${envName}.`);
  const stored = !!row.oauth_client_id || !!row.refresh_token_enc;
  if (stored && !env.DRIVE_CREDENTIALS_KEY) throw new Error("DRIVE_CREDENTIALS_KEY is not set, so the shelter's account cannot be decrypted.");
  const creds = await decideCredentials(
    stored ? { shelter_id: row.id, oauth_client_id: row.oauth_client_id, oauth_client_secret_enc: row.oauth_client_secret_enc, refresh_token_enc: row.refresh_token_enc, staged: row.staged } : null,
    row.uses_environment_google,
  );
  const root = decideRootFolder(row.drive_root_folder_id, row.uses_environment_google, env.GOOGLE_DRIVE_ROOT_FOLDER_ID ?? null);
  if (!root) throw new Error(`No Drive root folder for "${shelterKey}".`);
  return { drive: await driveAs(creds), root, shelterId: row.id };
}

/** Everything under the root, as planMoves() wants it. Read folder by folder, so nothing outside the root is seen. */
async function readTree(drive, rootId) {
  const nodes = new Map([[rootId, { id: rootId, name: "", parent: null, folder: true }]]);
  const queue = [rootId];
  while (queue.length) {
    const batch = queue.splice(0, 20);
    const q = `(${batch.map((id) => `'${id}' in parents`).join(" or ")}) and trashed=false`;
    let page = "";
    do {
      const j = await drive(`/files?q=${encodeURIComponent(q)}&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=nextPageToken,files(id,name,mimeType,parents,createdTime)${page}`);
      for (const f of j.files) {
        const parent = f.parents.find((p) => batch.includes(p));
        nodes.set(f.id, { id: f.id, name: f.name, parent, folder: f.mimeType === FOLDER, created: f.createdTime });
        if (f.mimeType === FOLDER) queue.push(f.id);
      }
      page = j.nextPageToken ? `&pageToken=${encodeURIComponent(j.nextPageToken)}` : "";
    } while (page);
  }
  return nodes;
}

const bangkokDay = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : null);

/** One record per Drive file the database gives a type and date for. The types are the ones the upload routes pass. */
async function readRecords(shelterId) {
  const s = lit(shelterId);
  const attachments = await query(`
    select a.id, a.owner_type::text as owner_type, a.drive_file_id, a.file_name, a.sub_folder, a.date_taken::text as date_taken, a.uploaded_at, a.purpose, a.media_kind,
      bt.date::text as bt_date, btt.name as bt_type, p.date::text as p_date, pt.name as p_type, cv.appointment_date::text as cv_date,
      e.event_date::text as event_date, b.bill_date::text as b_date, b.bill_period::text as b_period, b.date_precision::text as b_precision, bi.bill_date::text as bi_date
    from public.attachments a
    left join public.blood_tests bt on a.owner_type::text = 'blood_test' and bt.id = a.owner_id
    left join public.blood_test_types btt on btt.id = bt.blood_test_type_id
    left join public.procedures p on a.owner_type::text = 'procedure' and p.id = a.owner_id
    left join public.procedure_types pt on pt.id = p.procedure_type_id
    left join public.clinic_visits cv on a.owner_type::text = 'clinic_visit' and cv.id = a.owner_id
    left join public.fundraising_events e on a.owner_type::text = 'event' and e.id = a.owner_id
    left join public.bills b on a.owner_type::text = 'bill' and b.id = a.owner_id
    left join public.bills_inbox bi on a.owner_type::text = 'bill_inbox' and bi.id = a.owner_id
    where a.shelter_id = ${s} and a.drive_file_id is not null order by a.uploaded_at, a.id`);

  const records = new Map();
  const add = (driveId, row, about) => {
    const known = records.get(driveId);
    if (!known) return records.set(driveId, { driveId, dest: null, skip: null, precision: "day", ...about, rows: [row] });
    known.rows.push(row);
    // One lab report holding several panels: the loader names it after all of them.
    if (about.blood && known.blood && !known.type.split(", ").includes(about.type)) known.type = `${known.type}, ${about.type}`;
  };
  const noDate = (date) => (date ? null : "the record has no date");

  for (const a of attachments) {
    const video = a.media_kind === "video";
    const uploaded = bangkokDay(a.uploaded_at);
    let about;
    if (a.purpose === "payment_slip" || a.purpose === "bill" || a.purpose === "retired_bill" || /bill|stock_/.test(a.owner_type)) {
      const type = a.purpose === "payment_slip" ? "Payment slip" : "Bill";
      const precision = a.owner_type === "bill" && a.b_precision ? (a.b_precision === "none" ? "unknown" : a.b_precision) : "day";
      const date = (a.owner_type === "bill" ? (a.b_date ?? a.b_period) : a.owner_type === "bill_inbox" ? a.bi_date : null) ?? a.date_taken;
      about = { type, date, precision, skip: precision === "unknown" ? null : noDate(date) };
    } else if (a.owner_type === "resident") {
      const adoption = /^(\d{4})(\d{2})(\d{2})$/.exec(a.sub_folder ?? "");
      if (adoption) about = { type: video ? "Adoption video" : "Adoption photo", date: `${adoption[1]}-${adoption[2]}-${adoption[3]}` };
      else if (!a.sub_folder) about = { type: "", date: null, skip: "the record has no photo folder" };
      else about = { type: `${a.sub_folder} ${video ? "video" : "photo"}`, date: a.date_taken, dest: { kind: "photos" }, skip: noDate(a.date_taken) };
    } else if (a.owner_type === "blood_test") {
      about = { type: a.bt_type ?? "Blood test", date: a.bt_date, dest: { kind: "medical" }, skip: noDate(a.bt_date), blood: true };
    } else if (a.owner_type === "procedure") {
      about = { type: a.p_type ?? "Procedure", date: a.p_date, dest: { kind: "medical" }, skip: noDate(a.p_date) };
    } else if (a.owner_type === "clinic_visit") {
      const date = a.date_taken ?? a.cv_date?.slice(0, 10);
      about = { type: "Doctor report", date, dest: { kind: "photos" }, skip: noDate(date) };
    } else if (a.owner_type === "maintenance") about = { type: "Maintenance", date: uploaded };
    else if (a.owner_type === "project") about = { type: "Project", date: uploaded };
    else if (a.owner_type === "event") about = { type: "Event photo", date: a.event_date, skip: noDate(a.event_date) };
    else about = { type: "", date: null, skip: `no naming rule for a ${a.owner_type} file` };
    add(a.drive_file_id, { table: "attachments", id: a.id, fileName: a.file_name, subFolder: a.sub_folder, trackSubFolder: a.owner_type === "procedure" }, about);
  }

  const others = [
    ["community_outing_photos", "Outreach photo", `select t.id, t.drive_file_id, t.file_name, o.outing_on::text as date from public.community_outing_photos t join public.community_dog_outings o on o.id = t.outing_id where t.shelter_id = ${s}`],
    ["reels", "Reel", `select id, drive_file_id, file_name, (created_at at time zone 'Asia/Bangkok')::date::text as date from public.reels where shelter_id = ${s}`],
    ["adoption_update_submission_files", "Website update photo", `select id, drive_file_id, file_name, (uploaded_at at time zone 'Asia/Bangkok')::date::text as date from public.adoption_update_submission_files where shelter_id = ${s} and attachment_id is null`],
  ];
  for (const [table, type, sql] of others) {
    for (const r of await query(sql)) {
      if (!r.drive_file_id) continue;
      add(r.drive_file_id, { table, id: r.id, fileName: r.file_name }, { type, date: r.date, skip: noDate(r.date) });
    }
  }
  return [...records.values()];
}

/** Every Drive id any row of any table holds. */
async function referencedIds() {
  const cols = await query(
    `select c.table_name t, c.column_name c from information_schema.columns c
     join information_schema.tables x on x.table_schema = c.table_schema and x.table_name = c.table_name and x.table_type = 'BASE TABLE'
     where c.table_schema = 'public' and (c.column_name like '%drive%file_id' or c.column_name like '%drive_folder_id' or c.column_name in ('file_drive_id', 'drive_root_folder_id'))`,
  );
  if (!cols.some((c) => c.t === "attachments") || !cols.some((c) => c.t === "residents")) throw new Error("The list of Drive id columns looks wrong. Nothing was changed.");
  const rows = await query(cols.map((c) => `select "${c.c}"::text as id from public."${c.t}" where "${c.c}" is not null`).join(" union "));
  return new Set(rows.map((r) => r.id));
}

function print(plan) {
  const moves = plan.ops.filter((o) => o.op === "move");
  const bins = plan.ops.filter((o) => o.op === "bin");
  const db = plan.ops.filter((o) => o.op === "db");
  const areas = new Map();
  const area = (path) => path.split("/")[0];
  for (const o of [...moves, ...bins]) {
    const key = area(o.op === "move" ? o.fromPath : o.path);
    if (!areas.has(key)) areas.set(key, []);
    areas.get(key).push(o);
  }
  for (const [name, list] of [...areas].sort()) {
    console.log(`\n== ${name}`);
    for (const o of list) {
      if (o.op === "bin") {
        console.log(`  BIN (empty folder)  ${o.path}`);
        continue;
      }
      const renamed = o.name ? (o.from === o.to ? "RENAME" : "MOVE + RENAME") : "MOVE";
      console.log(`  ${renamed}${o.folder ? " (folder)" : ""}  ${o.fromPath}\n      -> ${o.toPath}`);
    }
  }
  if (plan.notes.length) console.log(`\n== Needs a look\n${plan.notes.map((n) => `  ${n}`).join("\n")}`);
  console.log("\n== Left alone (files)");
  for (const [k, n] of [...plan.skipped].sort()) console.log(`  ${n}  ${k}`);
  if (plan.deceased.length) {
    console.log("\n== Deceased residents whose files move: their offline index.html links by path, and is rewritten the next time their record is saved");
    for (const p of plan.deceased) console.log(`  ${p}`);
  }
  console.log(
    `\nTOTALS: ${plan.ops.filter((o) => o.op === "folder").length} folder(s) to create, ${moves.filter((o) => o.folder).length} folder move(s), ` +
      `${moves.filter((o) => !o.folder).length} file move/rename(s) (${moves.filter((o) => !o.folder && o.name).length} renamed), ${bins.length} empty folder(s) to the bin, ${db.length} database row(s) to follow.`,
  );
}

async function run(drive, plan) {
  const ids = new Map();
  const real = (id) => ids.get(id) ?? id;
  let done = 0;
  for (const o of plan.ops) {
    if (o.op === "folder") {
      const f = await drive("/files?fields=id&supportsAllDrives=true", { method: "POST", body: JSON.stringify({ name: o.name, mimeType: FOLDER, parents: [real(o.parent)] }) });
      ids.set(o.id, f.id);
    } else if (o.op === "move") {
      const parents = o.from === o.to ? "" : `&addParents=${real(o.to)}&removeParents=${real(o.from)}`;
      const f = await drive(`/files/${o.id}?supportsAllDrives=true&fields=id${parents}`, { method: "PATCH", body: JSON.stringify(o.name ? { name: o.name } : {}) });
      if (f.id !== o.id) throw new Error(`A move changed a file id (${o.id}). Stopped.`);
    } else if (o.op === "bin") {
      const q = encodeURIComponent(`'${real(o.id)}' in parents and trashed=false`);
      const inside = await drive(`/files?q=${q}&pageSize=1&fields=files(id)&supportsAllDrives=true&includeItemsFromAllDrives=true`);
      if (inside.files.length) console.log(`  not binned, it is not empty: ${o.path}`);
      else await drive(`/files/${real(o.id)}?supportsAllDrives=true`, { method: "PATCH", body: JSON.stringify({ trashed: true }) });
    } else {
      // A deceased resident's records are locked. Lifted for this one statement's transaction; the audit triggers stay on.
      const sets = Object.entries(o.set).map(([c, v]) => `${c} = ${lit(v)}`).join(", ");
      await query(`do $$ begin perform set_config('app.deceased_lock_bypass', 'on', true); update public.${o.table} set ${sets} where id = ${lit(o.id)}; end $$;`, false);
    }
    if (++done % 50 === 0) console.log(`  ${done}/${plan.ops.length}`);
  }
  return done;
}

async function main() {
  const { drive, root, shelterId } = await shelterDrive();
  const plan = planMoves({
    nodes: await readTree(drive, root),
    rootId: root,
    records: await readRecords(shelterId),
    referenced: await referencedIds(),
  });
  console.log(`${apply ? "APPLY" : "DRY RUN: nothing is changed"}. ${envName}, shelter ${shelterKey}.`);
  print(plan);
  const count = plan.ops.length;
  if (!count) {
    console.log("\nNothing to do.");
    return 0;
  }
  if (!apply) {
    console.log(`\nTo do it:\n  node scripts/drive-move-existing.mjs --env ${envName} --shelter ${shelterKey} --apply --confirm ${count}`);
    return 0;
  }
  if (value("--confirm") !== String(count)) throw new Error(`--apply needs --confirm ${count}. Nothing was changed.`);
  console.log(`\nDone: ${await run(drive, plan)} step(s). Run it again without --apply to see nothing left, then check-drive-ids.mjs.`);
  return 0;
}

main().then(
  (code) => exitWith(code),
  (e) => { console.error(`FAIL: ${e.message}`); return exitWith(1); },
);
