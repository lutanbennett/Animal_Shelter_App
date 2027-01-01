// Machine-drafted translations: the cron half. Every run (the same 15-minute
// trigger as the status alerts) it takes a few `translations` rows that are
// `pending`, has an engine (worker/translate-engines.mjs) write the other
// language, and saves the result as a DRAFT for a manager to check.
//
// What it will and will not do — the safety model, in one place:
//
//  - It only ever writes `status = 'draft'`. That literal is in `saveDraft`
//    and nowhere else; nothing here can produce 'approved', which is what the
//    public views show, so a bug in this file can put a bad draft in the
//    manager's queue but never on the website.
//  - Every write is conditional on the row still being `pending` and still
//    having the `updated_at` it was read with. A manager who typed a
//    translation, or staff who edited the source, in the meantime changed
//    one of those (the 0056 trigger bumps updated_at), so the write matches
//    nothing and the machine's text is dropped. It never overwrites a human.
//  - Volume is bounded three ways: BATCH rows per run, MAX_PER_RUN failures
//    before the run stops, and DAILY_REVIEWED machine drafts a day for the
//    `reviewed` tier, so a backlog reaches the managers ~20 a day, not all at
//    once. All three are vars (TRANSLATE_BATCH, TRANSLATE_REVIEWED_DAILY).
//  - A row the model fails on does not spin — see `recordFailure`.
//
// No schema changes: the failure memory lives in `engine` on the still-pending
// row ("mt-retry:<attempts>:<hash of the source>"), which nothing else reads
// while the row is pending.
//
// Talks to Supabase REST with the service-role key (a Wrangler secret,
// SUPABASE_SERVICE_ROLE_KEY — the same one scheduled alerts and release mail
// already use) against SUPABASE_URL (a plain var). That key bypasses RLS, so
// this file touches only `translations` and `translatable_fields`.

import { locales } from "../src/lib/i18n/locales.ts";
import { OutputRejected, pickEngine, translate } from "./translate-engines.mjs";

export const DEFAULT_BATCH = 2; // rows per run: 2 × 96 runs = 192 a day at most
export const DEFAULT_REVIEWED_DAILY = 20; // machine drafts a day for the manager-checked tier
export const MAX_ATTEMPTS = 3; // then the row is left for a manager to write
export const BACKOFF_MINUTES = [30, 180]; // wait after the 1st and 2nd failure
const WINDOW = 50; // pending rows looked at per run, oldest-changed first
const MARKER = "mt-retry";

const intVar = (value, fallback) => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

/**
 * The most subrequests runTranslations can make (#7dicq): four reads (fields, recent drafts, closed shelters, pending),
 * then per row the engine call and the save or the failure record. The cron starts it only if this much is left, so
 * it can never begin with a sliver and spend the heartbeat's reserve. Follows the code, not a measurement: change it with
 * runTranslations. An engine reached through a binding is not a subrequest at all, so the true spend is often lower.
 */
export function translationsMaxSubrequests(env) {
  return 4 + 2 * intVar(env.TRANSLATE_BATCH, DEFAULT_BATCH);
}

/**
 * The most subrequests runLabelDrafts and its run record can make (#7dicq): sign-in, the login's roles and the open
 * shelters (3), one shelter's label list (1), the engine call and the proposal per label, and the record (1). Not
 * configured, it makes none, so only the record. Counts ONE shelter's list: a login serving several shelters with
 * nothing to draft in the first few can spend one more per shelter, which the reserve's spare absorbs.
 */
export function labelDraftsMaxSubrequests(env) {
  if (missingLabelLogin(env).length || !env.SUPABASE_URL) return 1;
  // 3 to sign in and find the shelters, one list per language (#stkjb: Lao made it two), 2 per label, and its record.
  // A login serving several shelters spends more than this; runLabelDrafts checks what is left before each call.
  return 3 + LABEL_LANGUAGES.length + 2 * intVar(env.LABEL_DRAFT_BATCH, DEFAULT_LABEL_BATCH) + 1;
}

/** A short fingerprint of the source, so a failure count does not outlive an edit to it. */
export async function fingerprint(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest).slice(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** `{ attempts, hash }` from a failure marker in `engine`, else attempts 0. */
export function readMarker(engine) {
  const m = new RegExp(`^${MARKER}:(\\d+):([0-9a-f]+)$`).exec(engine ?? "");
  return m ? { attempts: Number(m[1]), hash: m[2] } : { attempts: 0, hash: null };
}

/** Failures that still count: only those recorded against this exact source. */
export function attemptsFor(row, hash) {
  const marker = readMarker(row.engine);
  return marker.hash === hash ? marker.attempts : 0;
}

/** Is this row worth trying now? False once given up, or while backing off. */
export function eligible(row, hash, nowMs) {
  const attempts = attemptsFor(row, hash);
  if (attempts >= MAX_ATTEMPTS) return false;
  if (attempts === 0) return true;
  const wait = BACKOFF_MINUTES[Math.min(attempts, BACKOFF_MINUTES.length) - 1] * 60_000;
  return nowMs - Date.parse(row.updated_at) >= wait;
}

function rest(env, fetchImpl) {
  const base = `${env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1`;
  const headers = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  };
  return async (path, init = {}) => {
    const response = await fetchImpl(`${base}/${path}`, {
      ...init,
      headers: { ...headers, ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers },
    });
    if (!response.ok) throw new Error(`supabase ${init.method ?? "GET"} ${path.split("?")[0]} → ${response.status}`);
    return response.status === 204 ? null : response.json();
  };
}

/** PATCH one row, only while it is still the pending row we read. Returns whether it matched. */
async function patchPending(api, row, body) {
  const filter = `id=eq.${row.id}&status=eq.pending&updated_at=eq.${encodeURIComponent(row.updated_at)}`;
  const rows = await api(`translations?${filter}&select=id`, {
    method: "PATCH",
    headers: { prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  return rows.length > 0;
}

/** The only place a machine result is saved. The status is a literal on purpose. */
function saveDraft(api, row, text, engineLabel, nowIso) {
  return patchPending(api, row, {
    text,
    engine: engineLabel,
    status: "draft",
    updated_at: nowIso,
  });
}

/**
 * Count the failure against this source. Three strikes (30 min, then 3 h,
 * apart) and the row is left alone: still pending, still in the manager's
 * queue to write by hand as before, no longer retried. Editing the source
 * changes the fingerprint, which gives it a fresh three. A row that fails
 * every run forever costs quota and log noise for nothing; one that is left
 * alone costs a manager the same as it did before this worker existed.
 */
async function recordFailure(api, row, hash, attempts, nowIso) {
  return patchPending(api, row, {
    engine: `${MARKER}:${attempts + 1}:${hash}`,
    updated_at: nowIso,
  });
}

/**
 * One cron run. Returns a summary (also logged). Never throws for a row or an
 * engine problem — the status alerts share this trigger and must still run —
 * only a bad configuration or an unreachable database surfaces as `error`.
 */
export async function runTranslations(env, { fetchImpl = fetch, now = Date.now(), log = console.log } = {}) {
  const summary = { drafted: 0, failed: 0, skipped: 0, note: null };
  try {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      summary.note = "SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set; not running";
      return summary;
    }
    const picked = pickEngine(env);
    if (!picked.engine) {
      summary.note = `not running: ${picked.reason}`;
      return summary;
    }

    const api = rest(env, fetchImpl);
    const nowIso = new Date(now).toISOString();
    const batch = intVar(env.TRANSLATE_BATCH, DEFAULT_BATCH);
    const dailyReviewed = intVar(env.TRANSLATE_REVIEWED_DAILY, DEFAULT_REVIEWED_DAILY);

    const fields = await api("translatable_fields?select=table_name,column_name,tier");
    const tierOf = new Map(fields.map((f) => [`${f.table_name}.${f.column_name}`, f.tier]));

    // Machine drafts already handed to managers in the last 24 hours (a human's
    // work is engine 'human' and does not count).
    const since = new Date(now - 24 * 3_600_000).toISOString();
    const recent = await api(
      `translations?select=table_name,column_name&status=eq.draft&engine=neq.human&updated_at=gte.${encodeURIComponent(since)}&limit=1000`,
    );
    let reviewedLeft = Math.max(
      0,
      dailyReviewed - recent.filter((r) => tierOf.get(`${r.table_name}.${r.column_name}`) === "reviewed").length,
    );

    // A closed shelter is skipped (#fu86i): its pending drafts stay pending and resume if it reopens. Filtered in the
    // query, not after it, so a closed shelter's backlog cannot fill the WINDOW and starve an open one.
    const closed = await api("shelters?select=id&archived_at=not.is.null");
    // A platform row (the product site's words, #ptxlq) has a NULL shelter, and SQL `null NOT IN (...)` is null, so a bare not.in dropped every
    // platform row the moment any shelter closed. The or= keeps them.
    const notClosed = closed.length ? `&or=(shelter_id.is.null,shelter_id.not.in.(${closed.map((c) => c.id).join(",")}))` : "";
    const pending = await api(
      "translations?select=id,table_name,column_name,source_lang,target_lang,source_text,engine,updated_at" +
        `&status=eq.pending&dormant=is.false${notClosed}&order=updated_at.asc&limit=${WINDOW}`,
    );

    let done = 0;
    for (const row of pending) {
      if (done >= batch) break;
      const tier = tierOf.get(`${row.table_name}.${row.column_name}`);
      if (!tier) continue; // not a field this worker knows how to treat
      if (tier === "reviewed" && reviewedLeft === 0) {
        summary.skipped += 1;
        continue;
      }
      const hash = await fingerprint(row.source_text);
      if (!eligible(row, hash, now)) {
        summary.skipped += 1;
        continue;
      }

      done += 1;
      const request = { text: row.source_text, from: row.source_lang, to: row.target_lang, tier };
      let text;
      let engineDown = false;
      try {
        text = await translate(env, picked, request, fetchImpl);
      } catch (err) {
        // An engine that throws (quota, outage) is likely to throw for the next
        // row too: count this one, then stop the run rather than burn the batch.
        // A model that merely wrote something unusable is that row's problem alone.
        engineDown = !(err instanceof OutputRejected);
        log(`translations: ${row.table_name}.${row.column_name} ${row.id}: ${err?.message ?? err}`);
      }

      if (text !== undefined) {
        if (await saveDraft(api, row, text, picked.label, nowIso)) {
          summary.drafted += 1;
          if (tier === "reviewed") reviewedLeft -= 1;
        } else {
          summary.skipped += 1; // edited or written by a person while we worked
        }
        continue;
      }
      summary.failed += 1;
      await recordFailure(api, row, hash, attemptsFor(row, hash), nowIso);
      if (engineDown) {
        summary.note = "engine error; stopped this run early";
        break;
      }
    }
  } catch (err) {
    summary.note = `error: ${err?.message ?? err}`;
    console.error(`translations: ${summary.note}`);
    return summary;
  }
  log(`translations: drafted ${summary.drafted}, failed ${summary.failed}, skipped ${summary.skipped}${summary.note ? ` (${summary.note})` : ""}`);
  return summary;
}

// ---------------------------------------------------------------------------
// Labels: the short words (diet names, places, website captions) that have no Thai.
//
// Prose above is written with the service key. A label cannot be: propose_label_th() asks
// has_permission('translations.propose'), which answers from auth.uid(), and the service key has
// none (measured 2026-11-01: 42501). So this half SIGNS IN as an ordinary machine login holding
// the Propose a Thai label card (0296) and nothing else, and calls the same functions a person's
// screen does. The access comes from the card and from nothing else: take the card away and this
// stops. It can only PROPOSE: approve_label_th() asks translations.manage, which the login lacks,
// so every proposal still waits for a person. docs/decisions/2026-11-01-translations-propose-app.md.
//
// Configuration, all three required, otherwise it does nothing and says so in one log line:
//   LABEL_DRAFT_EMAIL     the machine login's address        (plain var)
//   LABEL_DRAFT_PASSWORD  its password                       (Wrangler secret)
//   SUPABASE_ANON_KEY     the project's public anon key      (plain var; sign-in needs it)
// Per run it drafts at most LABEL_DRAFT_BATCH (default 2) labels, in the same spirit as BATCH above.
// ---------------------------------------------------------------------------

export const DEFAULT_LABEL_BATCH = 2;

// Every listed language but the English the labels are written in (0608: the RPCs take a language).
export const LABEL_LANGUAGES = locales.filter((l) => l !== "en");

/** Which of the three settings are absent. Empty means a login is configured. */
export function missingLabelLogin(env) {
  return ["LABEL_DRAFT_EMAIL", "LABEL_DRAFT_PASSWORD", "SUPABASE_ANON_KEY"].filter((k) => !env[k]);
}

// Every request below names a shelter. Since 0392 the database reads the shelter from the x-shelter-id header and
// scopes user_roles by it, so with no header the login holds NO card at all and propose_label_th() answers 42501
// (measured on dev, 2026-11-18, #lblcr). There is no request host in a cron to take it from, so the shelter comes
// from the login itself: its own user_roles rows, read with the service key. A login in two shelters is served in
// each in turn, with that shelter's header, so a draft is never written under another shelter's name.
//
// The returned summary carries `outcome`: 'ok', 'skipped' (deliberately not configured) or 'failed' (a thing that
// should have worked did not). worker/writer-runs.mjs records it, which is what makes a failure visible.
export async function runLabelDrafts(env, { fetchImpl = fetch, log = console.log, left = () => Infinity } = {}) {
  const summary = { proposed: 0, failed: 0, note: null, outcome: "ok" };
  const finish = (outcome, note) => {
    summary.outcome = outcome;
    summary.note = note;
    return summary;
  };
  try {
    const missing = missingLabelLogin(env);
    if (missing.length || !env.SUPABASE_URL) return finish("skipped", "no label login configured; skipped");
    const picked = pickEngine(env);
    if (!picked.engine) return finish("skipped", `not running: ${picked.reason}`);
    const base = env.SUPABASE_URL.replace(/\/$/, "");

    const signIn = await fetchImpl(`${base}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, "content-type": "application/json" },
      body: JSON.stringify({ email: env.LABEL_DRAFT_EMAIL, password: env.LABEL_DRAFT_PASSWORD }),
    });
    if (!signIn.ok) return finish("failed", `label login could not sign in (${signIn.status})`);
    const { access_token: token, user } = await signIn.json();
    if (!token || !user?.id) return finish("failed", "label login could not sign in (no token)");

    // The shelters this login holds a role in. Service key: a headerless read of user_roles by the login
    // itself would see nothing, which is the very fault this fixes.
    if (!env.SUPABASE_SERVICE_ROLE_KEY) return finish("failed", "SUPABASE_SERVICE_ROLE_KEY is not set; cannot find the label login's shelter");
    const rolesRes = await fetchImpl(
      `${base}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&archived_at=is.null&select=shelter_id`,
      { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } },
    );
    if (!rolesRes.ok) return finish("failed", `could not read the label login's shelters (${rolesRes.status})`);
    const heldIds = [...new Set((await rolesRes.json()).map((r) => r.shelter_id).filter(Boolean))];
    // A closed shelter is unreachable to people, so a draft for it is wasted work (#clsjb): drop archived ones.
    let shelters = heldIds;
    if (heldIds.length) {
      const openRes = await fetchImpl(`${base}/rest/v1/shelters?id=in.(${heldIds.join(",")})&archived_at=is.null&select=id`, {
        headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
      });
      if (!openRes.ok) return finish("failed", `could not read which shelters are open (${openRes.status})`);
      const open = new Set((await openRes.json()).map((r) => r.id));
      shelters = heldIds.filter((id) => open.has(id));
      if (!shelters.length) return finish("skipped", "every shelter the label login serves is closed; nothing to draft");
    }
    if (!shelters.length) return finish("failed", "the label login holds no role in any shelter, so it can propose nothing");

    const call = async (shelter, fn, body) => {
      const response = await fetchImpl(`${base}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
          "x-shelter-id": shelter,
        },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`supabase rpc ${fn} → ${response.status}`);
      return response.json();
    };

    let budget = intVar(env.LABEL_DRAFT_BATCH, DEFAULT_LABEL_BATCH);
    for (const shelter of shelters) {
      if (budget <= 0) break;
      // 'missing' is a label with no live Thai and no proposal waiting; anything else is left alone.
      for (const lang of LABEL_LANGUAGES) {
      if (budget <= 0) break;
      // One list here and this run's own record after it.
      if (left() < 2) {
        summary.note = "stopped for the subrequest budget; the rest wait for the next run";
        budget = 0;
        break;
      }
      const rows = await call(shelter, "label_translations_for", { p_lang: lang });
      const todo = rows.filter((r) => r.status === "missing" && r.source_text?.trim()).slice(0, budget);
      budget -= todo.length;

      for (const row of todo) {
        if (left() < 3) {
          summary.note = "stopped for the subrequest budget; the rest wait for the next run";
          budget = 0;
          break;
        }
        let text;
        try {
          text = await translate(env, picked, { text: row.source_text, from: "en", to: lang, tier: "machine" }, fetchImpl);
        } catch (err) {
          summary.failed += 1;
          log(`labels: ${row.table_name}.${row.column_name} ${row.row_id}: ${err?.message ?? err}`);
          if (!(err instanceof OutputRejected)) {
            summary.outcome = "failed";
            summary.note = "engine error; stopped this run early";
            budget = 0;
            break;
          }
          continue;
        }
        const landed = await call(shelter, "propose_label", {
          p_lang: lang,
          p_table: row.table_name,
          p_row_id: row.row_id,
          p_column: row.column_name,
          p_text: text,
        });
        if (landed === true) summary.proposed += 1;
      }
      }
    }
  } catch (err) {
    console.error(`labels: error: ${err?.message ?? err}`);
    return finish("failed", `error: ${err?.message ?? err}`);
  }
  log(`labels: proposed ${summary.proposed}, failed ${summary.failed}${summary.note ? ` (${summary.note})` : ""}`);
  return summary;
}
