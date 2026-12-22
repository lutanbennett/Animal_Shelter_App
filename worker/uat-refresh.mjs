// THE UAT REFRESH COPY MODULE (#uatrf t7): production's data, scrubbed, copied into UAT a few tables per cron tick.
// docs/decisions/2026-12-14-uat-refresh-schema.md is the specification; docs/decisions/2026-12-14-uat-refresh-app.md records
// what this file decided. The table list, order and scrub columns are the constant in ./uat-refresh-plan.mjs.
//
// ONE MODULE, TWO CALLERS: the production Worker's refresh cron (worker/index.mjs) calls runUatRefreshTick once per tick; the
// PC script (#uatrf t9) imports the same functions and loops them. Two copies of the copy logic would drift, and the one that
// drifted is the one that mails a real person. Everything above the "the tick" line is pure (no network), for the unit tests.
//
// HOW IT READS AND WRITES
//   production  read through PostgREST with the Worker's own service-role key, one page of rows per request, in key order.
//   UAT         written through the Supabase Management API's SQL endpoint with UAT_REFRESH_ACCESS_TOKEN, a token for the
//               Supabase account that holds UAT and nothing else. Production holds it; UAT never holds production's.
//               Each write is one transaction under session_replication_role = replica, so UAT's own triggers (audit, stamps,
//               translation queues, guards that refuse back-dated rows) do not fire on copied history, and foreign keys are
//               not checked mid-copy. That is why the WRITE is SQL and not PostgREST: through PostgREST every insert would
//               run UAT's triggers, and those rewrite or refuse exactly the rows a faithful copy needs.
//   progress    recorded in production through record_uat_refresh_run / record_uat_refresh_table (0538, service role only).
//
// THE SCRUB happens here, in memory, BEFORE the write, and the refusal check runs on the scrubbed rows: UAT never holds a live
// address, not even for one transaction.

import { COPY_TABLES, NOT_COPIED } from "./uat-refresh-plan.mjs";

/** The Worker secret holding the UAT write key: a Supabase access token for the account that holds only UAT. */
export const UAT_TOKEN_SECRET = "UAT_REFRESH_ACCESS_TOKEN";
/** The Worker variable naming UAT's Supabase project ref (20 lower-case letters; not a secret). */
export const UAT_REF_VAR = "UAT_REFRESH_PROJECT_REF";
/** The production Worker's second cron trigger (wrangler.jsonc), offset from the every-15-minutes one so the two never run together. */
export const UAT_REFRESH_CRON = "7,22,37,52 * * * *";
/** Rows per production read. PostgREST caps a read at 1000; smaller keeps each tick's CPU and request bodies small. */
export const PAGE_ROWS = 250;
export const PHONE_PLACEHOLDER = "+66 000 000 000";
export const TEXT_PLACEHOLDER = "[scrubbed]";
/**
 * The stem of what a Drive id column that cannot be empty holds in UAT: an id that matches no file, so the picture is
 * missing, not wrong. NOT written as-is -- drivePlaceholder() adds the row's key, because some of these columns are
 * UNIQUE and one shared value makes the second row of such a table a duplicate (#uatrf: memes, 2026-12-22).
 */
export const DRIVE_PLACEHOLDER = "uat-file-not-copied";
/** The tables swapped whole in one write, so UAT's own rows can be re-pointed from the old row to the new one by key. */
export const SWAP_TABLES = ["shelters", "roles"];

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const EMAIL_G = new RegExp(EMAIL.source, "g");
// Nine or more digits, spaces, dashes and one leading + allowed between them: a phone number, a national id.
const DIGITS = /\+?\d(?:[\s-]?\d){8,}/;
const DIGITS_G = new RegExp(DIGITS.source, "g");
const SCRUBBED_EMAIL = /^scrubbed\+[a-z0-9_]+-[a-z0-9-]*@example\.invalid$/;
const IDENT = /^[a-z_][a-z0-9_]*$/;
const PREPARED = Symbol("uat-refresh.prepared");

export const entryFor = (table) => COPY_TABLES.find((e) => e.table === table);
const ident = (name) => {
  if (!IDENT.test(name)) throw new Error(`unsafe identifier ${JSON.stringify(name)}`);
  return `"${name}"`;
};
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** The row's key as one unroutable, lower-case token: "3f2a…" or "page-key". */
export function rowKey(entry, row) {
  return entry.key.map((k) => String(row[k] ?? "")).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "");
}
export const scrubbedEmail = (entry, row) => `scrubbed+${entry.table}-${rowKey(entry, row)}@example.invalid`;
/**
 * What ONE row's not-null Drive id column holds in UAT. Per row, not one shared constant, for the same reason
 * scrubbedEmail is per row: four of these columns are UNIQUE (memes, reels and pending_photos each have
 * `drive_file_id text not null unique`; document_uploads has a unique index on (shelter_id, drive_file_id)), so a
 * single shared value made the second row of such a table violate it. It still matches no Drive file, which is the
 * only property the scrub needs. Measured 2026-12-22: a UAT refresh failed on memes at 112 of 129 tables, and
 * everything after memes in the plan -- bill_lines, bill_remittances, meter_readings -- never copied.
 */
export const drivePlaceholder = (entry, row) => `${DRIVE_PLACEHOLDER}-${rowKey(entry, row)}`;
export const scrubText = (s) => (typeof s === "string" ? s.replace(EMAIL_G, TEXT_PLACEHOLDER).replace(DIGITS_G, TEXT_PLACEHOLDER) : s);

/** A login rule that drops every row: the login IS what the row records, and no production login exists in UAT. */
export const clearsOnly = (entry) => Object.values(entry.logins ?? {}).includes("drop-row");
export const needsStandIn = (entry) => Object.values(entry.logins ?? {}).includes("stand-in");

/**
 * Login re-pointing and the scrub, applied to one page of production rows. Returns { rows, scrubbed } branded as prepared:
 * writeSql refuses rows that did not come through here, so "the scrub ran over this batch before the write" is structural.
 * scrubbed counts rows the scrub changed; zero is legitimate (contacts with no email), so it is shown, not judged.
 */
export function prepareRows(entry, rows, { standIn } = {}) {
  const logins = Object.entries(entry.logins ?? {});
  const s = entry.scrub ?? {};
  const notNull = new Set(s.notNull ?? []);
  let scrubbed = 0;
  const out = [];
  for (const original of rows) {
    if (clearsOnly(entry)) continue;
    const row = { ...original };
    for (const [col, rule] of logins) {
      if (row[col] == null) continue;
      if (rule === "null") row[col] = null;
      else if (rule === "stand-in") {
        if (!standIn) throw new Error(`${entry.table}.${col} names a production login and cannot be empty, and UAT has no Admin login to stand in`);
        row[col] = standIn;
      }
    }
    for (const col of entry.alsoEmpty ?? []) if (col in row) row[col] = null;
    for (const col of entry.driveIds ?? []) if (row[col] != null) row[col] = (entry.driveNotNull ?? []).includes(col) ? drivePlaceholder(entry, original) : null;
    let changed = false;
    const set = (col, v) => {
      if (row[col] !== v) { row[col] = v; changed = true; }
    };
    for (const col of s.email ?? []) if (row[col] != null && row[col] !== "") set(col, scrubbedEmail(entry, original));
    for (const col of s.phone ?? []) if (row[col] != null && row[col] !== "") set(col, notNull.has(col) ? PHONE_PLACEHOLDER : null);
    for (const col of s.text ?? []) if (typeof row[col] === "string") set(col, scrubText(row[col]));
    for (const col of s.replace ?? []) if (row[col] != null && row[col] !== "") set(col, TEXT_PLACEHOLDER);
    if (changed) scrubbed += 1;
    out.push(row);
  }
  return { rows: out, scrubbed, [PREPARED]: entry.table };
}

/**
 * THE REFUSAL, part (2) of the rule: after the scrub, no value in a scrubbed column still matches an email or a nine-digit run
 * (beyond the placeholders this file writes), and every scrubbed column is present on the rows read. This is what catches a
 * renamed column or a scrub rule that silently matched nothing. Returns the reason, or null when the batch may be written.
 */
export function scrubRefusal(entry, prepared) {
  if (prepared?.[PREPARED] !== entry.table) return `${entry.table}: the batch did not pass through the scrub`;
  for (const row of prepared.rows) {
    for (const col of entry.driveIds ?? []) {
      if (!(col in row)) return `${entry.table}.${col} is a Drive id column and production's rows do not have it: the plan is out of date`;
      if (row[col] != null && row[col] !== drivePlaceholder(entry, row)) return `${entry.table}.${col} still names a production Drive file after the blanking (row ${rowKey(entry, row)})`;
    }
  }
  const s = entry.scrub;
  if (!s) return null;
  const all = [...(s.email ?? []), ...(s.phone ?? []), ...(s.text ?? []), ...(s.replace ?? [])];
  for (const row of prepared.rows) {
    for (const col of all) {
      if (!(col in row)) return `${entry.table}.${col} is a scrub column and production's rows do not have it: the scrub rule is out of date`;
      const v = row[col];
      if (v == null || v === "") continue;
      const text = typeof v === "string" ? v : JSON.stringify(v);
      const ok = (s.email ?? []).includes(col) ? SCRUBBED_EMAIL.test(text)
        : (s.phone ?? []).includes(col) ? text === PHONE_PLACEHOLDER
        : (s.replace ?? []).includes(col) ? text === TEXT_PLACEHOLDER
        : !EMAIL.test(text) && !DIGITS.test(text);
      if (!ok) return `${entry.table}.${col} still holds an email address or phone number after the scrub (row ${rowKey(entry, row)})`;
    }
  }
  return null;
}

/**
 * Is the plan complete for this catalogue? `catalog` is { tables: string[] (bare names), columns: Map<table, Set<column>> }.
 * Used by CI (a catalogue read from the migrations) and at the start of every run (UAT's live catalogue). Every base table must
 * be copied or not copied, every table listed must exist, and every key, login and scrub column must exist. Returns problems.
 */
export function coverageProblems(catalog) {
  const problems = [];
  const listed = new Set([...COPY_TABLES.map((e) => e.table), ...Object.keys(NOT_COPIED)]);
  for (const t of catalog.tables) if (!listed.has(t)) problems.push(`${t}: a table that is neither copied nor on the not-copied list (worker/uat-refresh-plan.mjs)`);
  const present = new Set(catalog.tables);
  for (const t of listed) if (!present.has(t)) problems.push(`${t}: listed in worker/uat-refresh-plan.mjs but not a table in the schema`);
  for (const e of COPY_TABLES) {
    const cols = catalog.columns.get(e.table);
    if (!cols) continue;
    const s = e.scrub ?? {};
    const need = [...e.key, ...(e.driveIds ?? []), ...Object.keys(e.logins ?? {}), ...(e.alsoEmpty ?? []), ...(s.email ?? []), ...(s.phone ?? []), ...(s.text ?? []), ...(s.replace ?? [])];
    for (const c of need) if (!cols.has(c)) problems.push(`${e.table}.${c}: named in worker/uat-refresh-plan.mjs but not a column`);
  }
  for (const [t, n] of Object.entries(NOT_COPIED)) {
    const cols = catalog.columns.get(t);
    if (!cols) continue;
    for (const c of [...(n.repoint ?? []), ...(n.roles ? [n.roles] : [])]) if (!cols.has(c)) problems.push(`${t}.${c}: a re-point column that is not a column`);
  }
  return problems;
}

/**
 * Where the run has got to, from its recorded tables ([{ table_name, state, rows_copied, rows_scrubbed }]). Returns
 * { index, offset, rowsCopied, rowsScrubbed } for the next page to copy, { failed } when a table failed, or null when every
 * table is done. offset is rows_copied: every row read from a copied table is written (no row is dropped mid-table).
 */
export function nextWork(recorded) {
  const by = new Map(recorded.map((r) => [String(r.table_name).replace(/^public\./, ""), r]));
  for (const r of by.values()) if (r.state === "failed") return { failed: r };
  for (let index = 0; index < COPY_TABLES.length; index++) {
    const r = by.get(COPY_TABLES[index].table);
    if (r?.state === "done") continue;
    return { index, offset: r?.rows_copied ?? 0, rowsCopied: r?.rows_copied ?? 0, rowsScrubbed: r?.rows_scrubbed ?? 0 };
  }
  return null;
}

/** The production read for one page: a PostgREST path. */
export function readPath(entry, offset, limit = PAGE_ROWS) {
  const order = entry.key.map((k) => `${encodeURIComponent(k)}.asc`).join(",");
  return `/rest/v1/${encodeURIComponent(entry.table)}?select=*&order=${order}&offset=${offset}&limit=${limit}`;
}

function dollarTag(json) {
  for (let i = 0; i < 20; i++) {
    const tag = `$uatrf${Math.random().toString(36).slice(2, 10)}$`;
    if (!json.includes(tag)) return tag;
  }
  throw new Error("could not find a dollar-quote tag absent from the data");
}

/**
 * The UAT write for one prepared page: one transaction under replica role. `clear` deletes UAT's copy of the table first (the
 * first page). For a swap table (shelters, roles) the page is the whole table and UAT's own rows in NOT_COPIED are re-pointed
 * from the old row to the new one with the same key, inside the same transaction; rows with no match are deleted.
 * Columns production has and UAT lacks make the write fail with a message (UAT on another release), never a silent drop;
 * generated columns are left for UAT to compute.
 */
export function writeSql(entry, prepared, { clear }) {
  if (prepared?.[PREPARED] !== entry.table) throw new Error(`${entry.table}: refusing to write rows that did not pass through the scrub`);
  const t = ident(entry.table);
  const sql = ["begin;", "set local session_replication_role = replica;"];
  const swap = SWAP_TABLES.includes(entry.table);
  if (swap) {
    if (!clear) throw new Error(`${entry.table} is swapped whole and must be written in one page`);
    sql.push("drop table if exists _uatrf_old;");
    if (entry.table === "shelters") sql.push("create temp table _uatrf_old on commit drop as select id, key from public.shelters;");
    if (entry.table === "roles") sql.push("create temp table _uatrf_old on commit drop as select id, key, is_admin from public.roles;");
  }
  if (clear) sql.push(`delete from public.${t};`);
  if (prepared.rows.length) {
    const keys = [...new Set(prepared.rows.flatMap((r) => Object.keys(r)))];
    keys.forEach(ident);
    const json = JSON.stringify(prepared.rows);
    const tag = dollarTag(json);
    const arr = `array[${keys.map(lit).join(", ")}]::text[]`;
    sql.push(
      `do $uatrf_do$
declare v_cols text; v_missing text;
begin
  select string_agg(k, ', ') into v_missing from unnest(${arr}) k
   where not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = ${lit(entry.table)} and c.column_name = k);
  if v_missing is not null then
    raise exception 'UAT has no column % on ${entry.table}: is UAT on the same release as production?', v_missing;
  end if;
  select string_agg(format('%I', c.column_name), ', ' order by c.ordinal_position) into v_cols
    from information_schema.columns c
   where c.table_schema = 'public' and c.table_name = ${lit(entry.table)} and c.is_generated = 'NEVER' and c.column_name = any(${arr});
  execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::public.%I, $1)',
                 ${lit(entry.table)}, v_cols, v_cols, ${lit(entry.table)})
    using ${tag}${json}${tag}::jsonb;
end $uatrf_do$;`,
    );
  }
  if (entry.table === "shelters") {
    for (const [table, n] of Object.entries(NOT_COPIED)) {
      for (const col of n.repoint ?? []) {
        const tt = ident(table), c = ident(col);
        sql.push(`update public.${tt} x set ${c} = n.id from _uatrf_old o join public.shelters n on n.key = o.key where x.${c} = o.id and n.id <> o.id;`);
        sql.push(`delete from public.${tt} where ${c} is not null and ${c} not in (select id from public.shelters);`);
      }
    }
  }
  if (entry.table === "roles") {
    for (const [table, n] of Object.entries(NOT_COPIED)) {
      if (!n.roles) continue;
      const tt = ident(table), c = ident(n.roles);
      // By the role's key first; then the Admin role by its flag, so a shelter that names its Admin role differently on the two
      // environments still leaves UAT's Admin an Admin. Matched within the row's own (already re-pointed) shelter.
      sql.push(`update public.${tt} x set ${c} = n.id from _uatrf_old o join public.roles n on n.key = o.key where x.${c} = o.id and n.shelter_id = x.shelter_id and n.id <> o.id;`);
      sql.push(`update public.${tt} x set ${c} = n.id from _uatrf_old o join public.roles n on n.is_admin and o.is_admin where x.${c} = o.id and n.shelter_id = x.shelter_id and x.${c} not in (select id from public.roles);`);
      sql.push(`delete from public.${tt} where ${c} not in (select id from public.roles);`);
    }
  }
  sql.push("commit;");
  return sql.join("\n");
}

/** UAT's live catalogue, for coverageProblems at the start of a run. */
export const CATALOG_SQL = `select c.table_name as t, c.column_name as c
  from information_schema.columns c
  join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
 where c.table_schema in ('public', 'private') and t.table_type = 'BASE TABLE'`;
export function catalogFromRows(rows) {
  const columns = new Map();
  for (const r of rows) (columns.get(r.t) ?? columns.set(r.t, new Set()).get(r.t)).add(r.c);
  return { tables: [...columns.keys()], columns };
}
/** UAT's Admin login: the stand-in for a production login in a column that cannot be empty. */
export const STAND_IN_SQL = `select ur.user_id from public.user_roles ur join public.roles r on r.id = ur.role_id
 where r.is_admin order by ur.user_id limit 1`;

const refOf = (url) => /^https:\/\/([a-z0-9]{20})\.supabase\.co/.exec(url ?? "")?.[1] ?? null;

// ----------------------------------------------------------------------------------------------------------------------------
// THE TICK. Everything below talks to the network, through `fetchImpl` so the tests can stand in for it.

/** What is missing for a refresh to run here. Empty means configured. Reading env only: nothing is fetched. */
export function missingConfig(env) {
  return [
    !env.SUPABASE_URL && "SUPABASE_URL",
    !env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
    !env[UAT_TOKEN_SECRET] && UAT_TOKEN_SECRET,
    !env[UAT_REF_VAR] && UAT_REF_VAR,
  ].filter(Boolean);
}

/**
 * One cron tick: find the live run, copy as many pages as `budget` subrequests allow, record progress. Returns one line for the
 * log. Never throws. DOES NOTHING AT ALL (no request of any kind) when the UAT key or ref is not configured: that is the state
 * of every environment until Lutan adds the secret (#uatrf t8), and a queued run then simply waits (the console says so).
 */
export async function runUatRefreshTick(env, { budget = 40, fetchImpl = fetch, log = console } = {}) {
  const missing = missingConfig(env);
  if (missing.length) return `uat-refresh: skipped, not set: ${missing.join(", ")}`;
  const uatRef = String(env[UAT_REF_VAR]).trim();
  if (!/^[a-z0-9]{20}$/.test(uatRef)) return `uat-refresh: skipped, ${UAT_REF_VAR} is not a project ref`;
  if (uatRef === refOf(env.SUPABASE_URL)) return `uat-refresh: refused, ${UAT_REF_VAR} names this environment's own database`;

  let left = budget;
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const prodHeaders = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const call = async (url, init) => {
    left -= 1;
    const res = await fetchImpl(url, init);
    const text = await res.text();
    if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${url.replace(/\?.*$/, "")} answered ${res.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
  const prod = (path) => call(`${base}${path}`, { headers: prodHeaders });
  const rpc = (fn, body) => call(`${base}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...prodHeaders, "content-type": "application/json" }, body: JSON.stringify(body) });
  const uat = (query) => call(`https://api.supabase.com/v1/projects/${uatRef}/database/query`, {
    method: "POST",
    headers: { authorization: `Bearer ${env[UAT_TOKEN_SECRET]}`, "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });

  let run;
  try {
    [run] = await prod("/rest/v1/uat_refresh_runs?select=id,state&state=in.(queued,running)&order=created_at.asc&limit=1");
  } catch (err) {
    return `uat-refresh: failed, could not read the run list: ${err.message}`;
  }
  if (!run) return "uat-refresh: no run waiting";

  const recordTable = (index, state, copied, scrubbedCount, error = null) => rpc("record_uat_refresh_table", {
    p_run: run.id, p_table: `public.${COPY_TABLES[index].table}`, p_position: index, p_state: state,
    p_scrub_expected: Boolean(COPY_TABLES[index].scrub), p_rows_copied: copied, p_rows_scrubbed: scrubbedCount, p_error: error,
  });
  const failRun = async (message) => {
    try { await rpc("record_uat_refresh_run", { p_run: run.id, p_state: "failed", p_error: message }); } catch (err) { log.error(`uat-refresh: run failure not recorded: ${err.message}`); }
    return `uat-refresh: failed, ${message}`;
  };

  let work = null;
  try {
    if (run.state === "queued") await rpc("record_uat_refresh_run", { p_run: run.id, p_state: "running" });
    const recorded = await prod(`/rest/v1/uat_refresh_tables?select=table_name,state,rows_copied,rows_scrubbed&run_id=eq.${run.id}`);
    if (!recorded.length) {
      // The first tick of a run: is the plan complete for UAT's schema? An unlisted table refuses, as a missed scrub does.
      const problems = coverageProblems(catalogFromRows(await uat(CATALOG_SQL)));
      if (problems.length) return await failRun(`the table list does not match UAT's schema: ${problems.slice(0, 5).join("; ")}${problems.length > 5 ? ` (and ${problems.length - 5} more)` : ""}`);
    }
    work = nextWork(recorded);
    if (work?.failed) return await failRun(`table ${work.failed.table_name} failed`);
    let standIn;
    let pages = 0;
    // Each page costs a read, a write and (at a table's end) a record; one more is kept for the last record and the run's own.
    while (work && left >= 4) {
      const entry = COPY_TABLES[work.index];
      let rows = [];
      let complete;
      if (clearsOnly(entry)) {
        complete = true; // every row names a production login, which UAT does not have: the table is cleared, nothing is read
      } else if (SWAP_TABLES.includes(entry.table)) {
        for (let o = 0; ; o += PAGE_ROWS) {
          const page = await prod(readPath(entry, o));
          rows.push(...page);
          if (page.length < PAGE_ROWS) break;
          if (left < 4) throw new Error(`${entry.table} is too large to swap in one tick`);
        }
        complete = true;
      } else {
        rows = await prod(readPath(entry, work.offset));
        complete = rows.length < PAGE_ROWS;
      }
      if (needsStandIn(entry) && rows.length && standIn === undefined) standIn = (await uat(STAND_IN_SQL))?.[0]?.user_id ?? null;
      const prepared = prepareRows(entry, rows, { standIn });
      const refusal = scrubRefusal(entry, prepared);
      if (refusal) {
        await recordTable(work.index, "failed", work.rowsCopied, work.rowsScrubbed, refusal);
        return await failRun(refusal);
      }
      await uat(writeSql(entry, prepared, { clear: work.offset === 0 }));
      pages += 1;
      work = { ...work, offset: work.offset + prepared.rows.length, rowsCopied: work.rowsCopied + prepared.rows.length, rowsScrubbed: work.rowsScrubbed + prepared.scrubbed };
      if (complete) {
        await recordTable(work.index, "done", work.rowsCopied, work.rowsScrubbed);
        const index = work.index + 1;
        work = index < COPY_TABLES.length ? { index, offset: 0, rowsCopied: 0, rowsScrubbed: 0 } : null;
      }
    }
    if (!work) {
      await rpc("record_uat_refresh_run", { p_run: run.id, p_state: "done" });
      return `uat-refresh: done, ${pages} page(s) this tick, every table copied`;
    }
    if (work.offset > 0) await recordTable(work.index, "running", work.rowsCopied, work.rowsScrubbed);
    return `uat-refresh: ${pages} page(s) copied, next ${COPY_TABLES[work.index].table} (${work.index + 1} of ${COPY_TABLES.length})`;
  } catch (err) {
    const message = String(err?.message ?? err).slice(0, 1500);
    if (work && !work.failed) {
      try { await recordTable(work.index, "failed", work.rowsCopied, work.rowsScrubbed, message); } catch { /* the run's own failure below still says why */ }
    }
    return await failRun(work && !work.failed ? `${COPY_TABLES[work.index].table}: ${message}` : message);
  }
}
