// The UAT refresh copy module (#uatrf t7): the scrub, the refusal, the plan's order and one tick end to end against stand-ins
// for production's REST API and UAT's SQL endpoint. No network. The plan against the real schema is
// scripts/check-uat-refresh-coverage.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COPY_TABLES, NOT_COPIED } from "./uat-refresh-plan.mjs";
import {
  CATALOG_SQL, PAGE_ROWS, PHONE_PLACEHOLDER, STAND_IN_SQL, TEXT_PLACEHOLDER, UAT_REF_VAR, UAT_TOKEN_SECRET,
  coverageProblems, entryFor, nextWork, prepareRows, runUatRefreshTick, scrubRefusal, writeSql,
} from "./uat-refresh.mjs";

const contacts = entryFor("contacts");
const ID = "3f2a6c1e-0000-4000-8000-000000000001";

test("the scrub rewrites every named email, phone and free-text column of contacts", () => {
  const row = { id: ID, name: "Somchai", email: "somchai@gmail.com", phone: "081 234 5678", whatsapp: "+66812345678", line_id: "somchai.line", notes: "call 089-123-4567 or mail a.b@x.co", address: "12 Moo 3", archived_by: "auth-user" };
  const p = prepareRows(contacts, [row]);
  const [out] = p.rows;
  assert.equal(out.email, `scrubbed+contacts-${ID}@example.invalid`);
  assert.equal(out.phone, null);
  assert.equal(out.whatsapp, null);
  assert.equal(out.line_id, null);
  assert.equal(out.notes, `call ${TEXT_PLACEHOLDER} or mail ${TEXT_PLACEHOLDER}`);
  assert.equal(out.name, "Somchai", "names are deliberately not scrubbed");
  assert.equal(out.address, "12 Moo 3", "postal addresses are deliberately not scrubbed");
  assert.equal(out.archived_by, null, "a production login is emptied");
  assert.equal(p.scrubbed, 1);
  assert.equal(row.email, "somchai@gmail.com", "the production row itself is not changed");
  assert.equal(scrubRefusal(contacts, p), null);
});

test("a phone column that cannot be empty takes the placeholder; a replaced column is replaced whole", () => {
  const e = { table: "t", key: ["id"], scrub: { phone: ["phone"], replace: ["info"], notNull: ["phone"] } };
  const p = prepareRows(e, [{ id: 1, phone: "0812345678", info: "Dr A 053 123 456" }]);
  assert.deepEqual(p.rows[0], { id: 1, phone: PHONE_PLACEHOLDER, info: TEXT_PLACEHOLDER });
  assert.equal(scrubRefusal(e, p), null);
});

test("a row with nothing to scrub counts as not scrubbed, and is still carried", () => {
  const p = prepareRows(contacts, [{ id: ID, email: null, phone: "", whatsapp: null, line_id: null, notes: "quiet dog" }]);
  assert.equal(p.scrubbed, 0);
  assert.equal(p.rows.length, 1);
  assert.equal(scrubRefusal(contacts, p), null);
});

test("REFUSES a batch whose scrubbed column still holds an email or a nine-digit run", () => {
  const p = prepareRows(contacts, [{ id: ID, email: null, phone: null, whatsapp: null, line_id: null, notes: "x" }]);
  p.rows[0].notes = "ring 0812345678";
  assert.match(scrubRefusal(contacts, p), /contacts\.notes still holds/);
  p.rows[0].notes = "fine";
  p.rows[0].email = "real.person@gmail.com";
  assert.match(scrubRefusal(contacts, p), /contacts\.email still holds/);
});

test("REFUSES when production's rows lack a scrub column (a renamed column the scrub would silently miss)", () => {
  const p = prepareRows(contacts, [{ id: ID, e_mail: "renamed@gmail.com", phone: null, whatsapp: null, line_id: null, notes: null }]);
  assert.match(scrubRefusal(contacts, p), /contacts\.email is a scrub column and production's rows do not have it/);
});

test("REFUSES rows that did not pass through the scrub, at the check and at the write", () => {
  const raw = { rows: [{ id: ID, email: "scrubbed+contacts-x@example.invalid" }], scrubbed: 0 };
  assert.match(scrubRefusal(contacts, raw), /did not pass through the scrub/);
  assert.throws(() => writeSql(contacts, raw, { clear: true }), /did not pass through the scrub/);
});

test("login rules: a column that cannot be empty takes UAT's Admin, and refuses when UAT has none; an assignee table carries nothing", () => {
  const bills = entryFor("meter_readings");
  assert.equal(prepareRows(bills, [{ id: 1, added_by: "prod-user", voided_by: "prod-user" }], { standIn: "uat-admin" }).rows[0].added_by, "uat-admin");
  assert.throws(() => prepareRows(bills, [{ id: 1, added_by: "prod-user" }], { standIn: null }), /no Admin login to stand in/);
  assert.equal(prepareRows(entryFor("maintenance_assignees"), [{ maintenance_id: 1, user_id: "prod-user" }]).rows.length, 0);
});

test("an unlisted table refuses, and so does a scrub column the schema no longer has", () => {
  const tables = [...COPY_TABLES.map((e) => e.table), ...Object.keys(NOT_COPIED)];
  const columns = new Map(tables.map((t) => [t, new Set(["id", "shelter_id", "role_id", "subject_shelter_id", ...Object.values(entryFor(t) ?? {}).flatMap((v) => (Array.isArray(v) ? v : typeof v === "object" ? Object.entries(v).flat(2) : []))])]));
  for (const e of COPY_TABLES) for (const k of e.key) columns.get(e.table).add(k);
  assert.deepEqual(coverageProblems({ tables, columns }), []);
  assert.match(coverageProblems({ tables: [...tables, "new_people_table"], columns }).join(), /new_people_table: a table that is neither copied nor on the not-copied list/);
  columns.get("contacts").delete("email");
  assert.match(coverageProblems({ tables, columns }).join(), /contacts\.email: named in .* but not a column/);
});

test("the order respects dependencies: shelters before residents before weight, roles before role_cards", () => {
  const at = (t) => COPY_TABLES.findIndex((e) => e.table === t);
  assert.ok(at("shelters") < at("residents") && at("residents") < at("weight"));
  assert.ok(at("roles") < at("role_cards"));
  assert.ok(at("contacts") < at("donations"));
});

test("nextWork resumes a table mid-way from its rows copied, and moves on past done tables", () => {
  assert.deepEqual(nextWork([]), { index: 0, offset: 0, rowsCopied: 0, rowsScrubbed: 0 });
  const done = COPY_TABLES.slice(0, 2).map((e) => ({ table_name: `public.${e.table}`, state: "done", rows_copied: 1, rows_scrubbed: 0 }));
  assert.deepEqual(nextWork([...done, { table_name: `public.${COPY_TABLES[2].table}`, state: "running", rows_copied: 500, rows_scrubbed: 7 }]), { index: 2, offset: 500, rowsCopied: 500, rowsScrubbed: 7 });
  assert.equal(nextWork(COPY_TABLES.map((e) => ({ table_name: `public.${e.table}`, state: "done" }))), null);
  assert.ok(nextWork([{ table_name: "public.contacts", state: "failed", error: "x" }]).failed);
});

test("the write is one transaction under replica role, clears on the first page only, and re-points UAT's own rows on the shelter swap", () => {
  const p = prepareRows(contacts, [{ id: ID, email: "a@b.co", phone: null, whatsapp: null, line_id: null, notes: null }]);
  const first = writeSql(contacts, p, { clear: true });
  assert.match(first, /^begin;\nset local session_replication_role = replica;\ndelete from public\."contacts";/);
  assert.match(first, /commit;$/);
  assert.ok(!first.includes("a@b.co"), "the real address never reaches the SQL");
  assert.ok(!writeSql(contacts, p, { clear: false }).includes("delete from"));
  const shelters = writeSql(entryFor("shelters"), prepareRows(entryFor("shelters"), [{ id: ID, key: "shelter-a", account_holder_email: null, account_holder_phone: null, account_holder_whatsapp: null }]), { clear: true });
  assert.match(shelters, /create temp table _uatrf_old on commit drop as select id, key from public\.shelters;/);
  assert.match(shelters, /update public\."shelter_hosts" x set "shelter_id" = n\.id from _uatrf_old o join public\.shelters n on n\.key = o\.key/);
  assert.match(shelters, /update public\."shelter_drive_credentials"/);
  const roles = writeSql(entryFor("roles"), prepareRows(entryFor("roles"), []), { clear: true });
  assert.match(roles, /update public\."user_roles" x set "role_id" = n\.id .* n\.key = o\.key/);
  assert.match(roles, /n\.is_admin and o\.is_admin/);
  assert.throws(() => writeSql(entryFor("roles"), prepareRows(entryFor("roles"), []), { clear: false }), /swapped whole/);
});

// ---- one tick, against stand-ins ------------------------------------------------------------------------------------------

const UAT_REF = "fsjagxmxjosauwmxwype";
const env = { SUPABASE_URL: "https://dbkodyyxxhtygxcxmfcu.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service", [UAT_TOKEN_SECRET]: "uat-token", [UAT_REF_VAR]: UAT_REF };
const quiet = { error() {}, log() {} };

function fakeWorld({ run = { id: "run-1", state: "queued" }, recorded = [], rows = {}, catalog } = {}) {
  const calls = [];
  const uatSql = [];
  const catalogRows = catalog ?? [...COPY_TABLES.map((e) => e.table), ...Object.keys(NOT_COPIED)].flatMap((t) => {
    const e = entryFor(t);
    const s = e?.scrub ?? {};
    const cols = new Set(["id", "shelter_id", "role_id", "subject_shelter_id", ...(e?.key ?? []), ...Object.keys(e?.logins ?? {}), ...(e?.alsoEmpty ?? []), ...(e?.driveIds ?? []), ...(s.email ?? []), ...(s.phone ?? []), ...(s.text ?? []), ...(s.replace ?? [])]);
    return [...cols].map((c) => ({ t, c }));
  });
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    const ok = (body) => new Response(JSON.stringify(body), { status: 200 });
    if (url.startsWith("https://api.supabase.com/")) {
      const { query } = JSON.parse(init.body);
      uatSql.push(query);
      if (query === CATALOG_SQL) return ok(catalogRows);
      if (query === STAND_IN_SQL) return ok([{ user_id: "uat-admin" }]);
      return new Response(JSON.stringify([]), { status: 201 });
    }
    if (url.includes("/rest/v1/uat_refresh_runs")) return ok(run ? [run] : []);
    if (url.includes("/rest/v1/uat_refresh_tables")) return ok(recorded);
    if (url.includes("/rest/v1/rpc/")) return ok(null);
    const table = decodeURIComponent(/\/rest\/v1\/([a-z_]+)\?/.exec(url)[1]);
    const offset = Number(/offset=(\d+)/.exec(url)[1]);
    return ok((rows[table] ?? []).slice(offset, offset + PAGE_ROWS));
  };
  const rpcs = () => calls.filter((c) => c.url.includes("/rpc/")).map((c) => ({ fn: c.url.split("/rpc/")[1], ...JSON.parse(c.init.body) }));
  return { fetchImpl, calls, uatSql, rpcs };
}

test("with no UAT key configured the tick makes NO request at all", async () => {
  const w = fakeWorld();
  const line = await runUatRefreshTick({ ...env, [UAT_TOKEN_SECRET]: undefined }, { fetchImpl: w.fetchImpl, log: quiet });
  assert.match(line, new RegExp(`skipped, not set: ${UAT_TOKEN_SECRET}`));
  assert.equal(w.calls.length, 0);
});

test("refuses a UAT ref that names production's own database, before any request", async () => {
  const w = fakeWorld();
  const line = await runUatRefreshTick({ ...env, [UAT_REF_VAR]: "dbkodyyxxhtygxcxmfcu" }, { fetchImpl: w.fetchImpl, log: quiet });
  assert.match(line, /names this environment's own database/);
  assert.equal(w.calls.length, 0);
});

test("with no run waiting the tick reads once and writes nothing", async () => {
  const w = fakeWorld({ run: null });
  assert.equal(await runUatRefreshTick(env, { fetchImpl: w.fetchImpl, log: quiet }), "uat-refresh: no run waiting");
  assert.equal(w.calls.length, 1);
});

test("a whole run copies every table into UAT, scrubbed, and records it done", async () => {
  const rows = {
    contacts: [{ id: ID, email: "real@gmail.com", phone: "0812345678", whatsapp: null, line_id: null, notes: "x", archived_by: null }],
    shelters: [{ id: "s-prod", key: "shelter-a", account_holder_email: "owner@gmail.com", account_holder_phone: null, account_holder_whatsapp: null }],
  };
  const w = fakeWorld({ rows });
  const line = await runUatRefreshTick(env, { budget: 1000, fetchImpl: w.fetchImpl, log: quiet });
  assert.match(line, /done/);
  const r = w.rpcs();
  assert.equal(r[0].fn, "record_uat_refresh_run");
  assert.equal(r[0].p_state, "running");
  assert.equal(r.at(-1).p_state, "done");
  const done = r.filter((x) => x.fn === "record_uat_refresh_table" && x.p_state === "done");
  assert.equal(done.length, COPY_TABLES.length);
  const c = done.find((x) => x.p_table === "public.contacts");
  assert.equal(c.p_rows_copied, 1);
  assert.equal(c.p_rows_scrubbed, 1);
  assert.equal(c.p_scrub_expected, true);
  const all = w.uatSql.join("\n");
  assert.ok(!all.includes("real@gmail.com") && !all.includes("owner@gmail.com") && !all.includes("0812345678"), "nothing live reached UAT");
  assert.ok(all.includes(`scrubbed+contacts-${ID}@example.invalid`));
  assert.ok(w.uatSql.filter((q) => q.startsWith("begin;")).every((q) => q.includes("session_replication_role = replica")));
});

test("the tick stops at its subrequest budget and records where it got to", async () => {
  const w = fakeWorld({ run: { id: "run-1", state: "running" } });
  const line = await runUatRefreshTick(env, { budget: 12, fetchImpl: w.fetchImpl, log: quiet });
  assert.match(line, /page\(s\) copied, next /);
  assert.ok(w.calls.length <= 12, `${w.calls.length} requests against a budget of 12`);
});

test("an unlisted table in UAT's schema fails the run before anything is written", async () => {
  const base = [...COPY_TABLES.map((e) => e.table), ...Object.keys(NOT_COPIED)];
  const catalog = [...base.flatMap((t) => (entryFor(t) ? [...new Set([...entryFor(t).key, ...Object.keys(entryFor(t).logins ?? {}), ...(entryFor(t).alsoEmpty ?? []), ...(entryFor(t).driveIds ?? []), ...Object.values(entryFor(t).scrub ?? {}).flat()])].map((c) => ({ t, c })) : [{ t, c: "id" }, { t, c: "shelter_id" }, { t, c: "role_id" }, { t, c: "subject_shelter_id" }])), { t: "brand_new_table", c: "id" }];
  const w2 = fakeWorld({ catalog });
  const line = await runUatRefreshTick(env, { fetchImpl: w2.fetchImpl, log: quiet });
  assert.match(line, /failed, the table list does not match UAT's schema: brand_new_table/);
  assert.ok(!w2.uatSql.some((q) => q.startsWith("begin;")), "no write was made");
  assert.equal(w2.rpcs().at(-1).p_state, "failed");
});

test("a missed scrub fails the table and the run, and that table is never written", async () => {
  const rows = { contacts: [{ id: ID, e_mail: "renamed@gmail.com", phone: null, whatsapp: null, line_id: null, notes: null }] };
  const w = fakeWorld({ rows });
  const line = await runUatRefreshTick(env, { budget: 1000, fetchImpl: w.fetchImpl, log: quiet });
  assert.match(line, /failed, contacts\.email is a scrub column/);
  assert.ok(!w.uatSql.some((q) => q.includes('public."contacts"')), "contacts was not written");
  const failed = w.rpcs().filter((x) => x.p_state === "failed");
  assert.deepEqual(failed.map((x) => x.fn).sort(), ["record_uat_refresh_run", "record_uat_refresh_table"]);
});

test("the refresh trigger is on production only, and equals UAT_REFRESH_CRON; production names UAT as its target", async () => {
  const { readWranglerConfig } = await import("../scripts/lib/wrangler.mjs");
  const { UAT_REFRESH_CRON } = await import("./uat-refresh.mjs");
  const config = readWranglerConfig();
  assert.ok(config.env.production.triggers.crons.includes(UAT_REFRESH_CRON));
  assert.equal(config.env.production.vars[UAT_REF_VAR], UAT_REF);
  for (const [name, e] of Object.entries(config.env)) if (name !== "production") assert.ok(!(e.triggers?.crons ?? []).includes(UAT_REFRESH_CRON), `${name} has the refresh trigger`);
});

test("paired columns are emptied together, and a paid order keeps its paid_at with the stand-in as payer (#uatrf t13)", () => {
  const sub = COPY_TABLES.find((e) => e.table === "adoption_update_submissions");
  const r = prepareRows(sub, [{ id: 1, reviewed_by: "prod-user", reviewed_at: "2026-12-01", sender_email: null, note: null }]).rows[0];
  assert.equal(r.reviewed_by, null);
  assert.equal(r.reviewed_at, null);
  const orders = COPY_TABLES.find((e) => e.table === "merch_orders");
  const o = prepareRows(orders, [{ id: 1, payment_state: "paid", paid_by: "prod-user", paid_at: "2026-12-01", updated_by: "prod-user", buyer_email: null, buyer_phone: null }], { standIn: "uat-admin" }).rows[0];
  assert.equal(o.paid_by, "uat-admin");
  assert.equal(o.paid_at, "2026-12-01");
});

test("Drive ids are blanked on the way in: null where allowed, a placeholder where not, and the refusal catches one that slipped through (#uatrf t4, option b)", async () => {
  const { COPY_TABLES } = await import("./uat-refresh-plan.mjs");
  const { drivePlaceholder } = await import("./uat-refresh.mjs");
  const residents = COPY_TABLES.find((e) => e.table === "residents");
  const attachments = COPY_TABLES.find((e) => e.table === "attachments");
  const a = prepareRows(residents, [{ id: ID, profile_photo_drive_file_id: "1AbC", drive_folder_id: null, deceased_summary_drive_file_id: "x", deceased_index_drive_file_id: "y" }]);
  assert.equal(a.rows[0].profile_photo_drive_file_id, null);
  assert.equal(a.rows[0].deceased_summary_drive_file_id, null);
  assert.equal(scrubRefusal(residents, a), null);
  const b = prepareRows(attachments, [{ id: ID, drive_file_id: "1RealProdFile" }]);
  assert.equal(b.rows[0].drive_file_id, drivePlaceholder(attachments, { id: ID }));
  assert.equal(scrubRefusal(attachments, b), null);
  b.rows[0].drive_file_id = "1RealProdFile";
  assert.match(scrubRefusal(attachments, b), /still names a production Drive file/);
});

test("a UNIQUE not-null Drive id column gets a DIFFERENT placeholder per row, so the second row is not a duplicate (#uatrf, memes 2026-12-22)", async () => {
  const { COPY_TABLES } = await import("./uat-refresh-plan.mjs");
  const { DRIVE_PLACEHOLDER } = await import("./uat-refresh.mjs");
  // memes, reels and pending_photos each declare `drive_file_id text not null unique`; document_uploads has a unique
  // index on (shelter_id, drive_file_id). One shared placeholder made the SECOND row of such a table violate it, and a
  // real refresh died on memes at 112 of 129 tables with 23505 duplicate key value violates unique constraint.
  for (const name of ["memes", "reels", "pending_photos", "document_uploads"]) {
    const entry = COPY_TABLES.find((e) => e.table === name);
    assert.ok(entry, `${name} is in the copy plan`);
    assert.ok((entry.driveNotNull ?? []).includes("drive_file_id"), `${name}.drive_file_id is a not-null Drive id`);
    const prepared = prepareRows(entry, [
      { id: "11111111-1111-4111-8111-111111111111", drive_file_id: "1ProdFileA", shelter_id: "3f2a6c1e-0000-4000-8000-0000000000aa" },
      { id: "22222222-2222-4222-8222-222222222222", drive_file_id: "1ProdFileB", shelter_id: "3f2a6c1e-0000-4000-8000-0000000000aa" },
    ], { standIn: "uat-admin" });
    const ids = prepared.rows.map((r) => r.drive_file_id);
    assert.equal(ids.length, 2, `${name}: both rows kept`);
    assert.notEqual(ids[0], ids[1], `${name}: the two rows must not share a Drive id, or the unique constraint fires`);
    for (const v of ids) {
      assert.ok(v.startsWith(DRIVE_PLACEHOLDER), `${name}: still built from the placeholder stem, so it matches no Drive file`);
      assert.ok(!v.includes("1ProdFile"), `${name}: no production Drive id survived`);
    }
    assert.equal(scrubRefusal(entry, prepared), null, `${name}: the refusal accepts the per-row placeholder`);
    // and it still refuses a production id smuggled into the same column
    prepared.rows[1].drive_file_id = "1ProdFileB";
    assert.match(scrubRefusal(entry, prepared), /still names a production Drive file/, `${name}: the refusal was not weakened`);
  }
});
