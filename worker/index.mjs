// The Worker in front of the site: edge cache, then the Pi, then itself.
//
// Cloudflare's free plan gives a Worker 10 ms of CPU per request and a
// Next.js page render costs 30–40 ms, so rendering here throws the
// occasional 1102 "Worker exceeded resource limits" (2026-09-22, the first
// evening with real data on the home page). Rendering somewhere with real
// CPU — the Raspberry Pi in Suphan Buri, reached through a Cloudflare
// Tunnel — fixes that; keeping this Worker as the fallback means a power
// cut at the Pi degrades the site to "what it was before" rather than to
// nothing. docs/pi-hosting.md is the runbook.
//
// Per request, in order:
//
//   1. Edge cache. An anonymous GET for a public page (the home page,
//      /adopt, /our-work, /foster, /volunteer, /donate, /friends, /privacy — the list in
//      src/lib/public-paths.ts) is answered from the Cache API for
//      CACHE_TTL_SECONDS without touching any origin. Keyed by URL and the
//      `locale` cookie, skipped when a Supabase auth cookie is present (a
//      signed-in visitor sees a different header) and for RSC payload
//      requests (same URL, different body). ~1 ms of CPU. Only
//      while the effective website state is "open" (the more closed of
//      PUBLIC_SITE and the shelter's own setting, worker/cache-guard.mjs):
//      a locked or off site's pages, the holding page included, are never
//      stored, so none outlives the switch (#wbcch).
//
//   2. The Pi. When ORIGIN_HOST is set, the request is replayed against it
//      with a shared secret header (a WAF rule on that hostname rejects
//      requests without it) and the response streamed back. ~2 ms of CPU.
//      Tunnel down (530), app down behind the tunnel (502) or a gateway
//      timeout → step 3, for a GET/HEAD/OPTIONS, as is one that gets no
//      answer at all within ORIGIN_TIMEOUT_MS. A POST goes to step 3 in two
//      cases. One: the 530, where the edge found no tunnel to hand it to, so
//      it never reached the Pi, and sign-in and saving keep working with the
//      Pi off the network (2026-10-02). Two, since (C) of the Pi failover
//      programme: its path is on WRAPPED_WRITE_PATHS
//      (src/lib/write-requests.ts), where every write carries a request id
//      the database refuses a second time (0292), so replaying a write the
//      Pi already applied comes back as that first write's own answer. Such
//      a write is time-bounded like a read, too. On any other path a failed
//      write is still NOT retried — the Pi may have already recorded the
//      intake, and a second copy is worse than an error the user can see —
//      it is answered with a 503 (worker/origin.mjs).
//
//   3. Itself: the OpenNext handler that has served the site so far, at
//      full CPU cost. With ORIGIN_HOST unset this is the only step, and the
//      Worker behaves exactly as before this file existed.
//
// Before all three: /api/releases/* is answered here and never cached or
// sent to the Pi — only this Worker knows whether it announces (release-mail.mjs).
// So is /api/csp-report, where browsers send CSP violation reports: it must
// work with the Pi down, and a report is logged here, not on the Pi's disk
// (csp-report.mjs). /api/pi-status (pi-status.mjs) too: it is the Worker's
// word on whether the Pi can be reached.
//
// /api/version is the opposite case and must stay that way: the app answers it
// (src/app/api/version/route.ts), so it reports what the Pi runs. It is not on
// the cached page list, so nothing here stores it.
//
// Besides requests, a cron trigger: `scheduled` below runs the status
// alerts every 15 minutes (wrangler.jsonc, src/lib/status/alerts.ts) and then
// the machine-drafted translations (worker/translations.mjs). Production has a
// second trigger, UAT_REFRESH_CRON, whose tick runs the UAT refresh and nothing
// else (worker/uat-refresh.mjs).
//
// `x-lanna-served-by` (pi | worker) and `x-lanna-cache` (HIT | MISS | BYPASS)
// on every response say which path a request took.

import openNext from "../.open-next/worker.js";
import { handleBillsEmail } from "./bills-email.mjs";
import { handleReleaseRequest } from "./release-mail.mjs";
import { originOrLocal } from "./origin.mjs";
import { withShelter } from "./shelter.mjs";
import { handleTagHost } from "./tag-host.mjs";
import { siteIsOpenForCache } from "./cache-guard.mjs";
import { handleCspReport } from "./csp-report.mjs";
import { handlePiStatus } from "./pi-status.mjs";
import { withSecurityHeaders } from "./security-headers.mjs";
import { labelDraftsMaxSubrequests, runLabelDrafts, runTranslations, translationsMaxSubrequests } from "./translations.mjs";
import { reportWriterRun, reportStage, drainLine, stagedSweepLine, answeredLine } from "./writer-runs.mjs";
import { recordHeartbeat, finishHeartbeat } from "./heartbeat.mjs";
import { runTrialNotice } from "./trial-notice.mjs";
import { meterSubrequests, sweepGoesFirst, SUBREQUEST_LIMIT, SUBREQUEST_RESERVE } from "./subrequests.mjs";
import { dueAtThisTick, isNightIn, isThailandMorning, nightAtThisTick, FALLBACK_ZONE } from "./morning.mjs";
import { runUatRefreshTick, UAT_REFRESH_CRON } from "./uat-refresh.mjs";
import { runMonthlyTrigger } from "./monthly-check.mjs";
import { isEdgeCachedPage, localePathRest, pathLocale } from "../src/lib/public-paths.ts";
import { localeFromAcceptLanguage } from "../src/lib/i18n/locales.ts";
import { logoCacheKey } from "./logo-key.mjs";
import { rangedAsset, RANGED_ASSET_PATH } from "./asset-range.mjs";
import { SITE_LOCK_PATH, siteLockAnswer } from "./site-lock.mjs";

// OpenNext's Durable Object classes must stay exported from the entry module.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";

const CACHE_TTL_SECONDS = 600;

// What the edge may cache comes from src/lib/public-paths.ts, the one list of
// public pages. /r/ and /e/ are public but deliberately not cached (the reason
// is written beside NOT_EDGE_CACHED_PAGE_PREFIXES there). Not /login (forms),
// not /api/photos (already edge-cached by its own Cache-Control headers).
// /api/shelter-logo is kept by serveLogo() below (#lgcch).
const isPublicPage = isEdgeCachedPage;

function cookieValue(request, name) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

function hasAuthCookie(request) {
  // @supabase/ssr stores the session in cookies named sb-<ref>-auth-token(.N).
  return /(?:^|;\s*)sb-[^=]*=/.test(request.headers.get("cookie") ?? "");
}

function isCacheable(request, url) {
  return (
    request.method === "GET" &&
    isPublicPage(localePathRest(url.pathname) ?? url.pathname) &&
    !request.headers.has("rsc") &&
    !hasAuthCookie(request)
  );
}

/**
 * One cache entry per URL per language. A /th/ path names Thai itself, so its
 * key is the path (already distinct) plus __locale=th, whatever cookie it carries.
 * A bare path keeps the old key: cookie, else Accept-Language.
 */
function cacheKeyFor(request, url) {
  const key = new URL(url);
  key.searchParams.set("__locale", pathLocale(key.pathname)?.locale ?? (cookieValue(request, "locale") ?? localeFromAcceptLanguage(request.headers.get("accept-language"))));
  return new Request(key.toString(), { method: "GET" });
}

function withHeaders(response, extra) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(extra)) out.headers.set(k, v);
  return out;
}

async function serve(request, env, ctx) {
  const { response, servedBy } = await originOrLocal(request, env, (forLocal) => openNext.fetch(forLocal, env, ctx));
  return withHeaders(response, { "x-lanna-served-by": servedBy });
}

async function serveLogo(request, url, env, ctx) {
  const cache = caches.default;
  const key = logoCacheKey(request, url);
  const hit = await cache.match(key);
  if (hit) return withHeaders(hit, { "x-lanna-cache": "HIT" });
  const response = await serve(request, env, ctx);
  const cc = response.headers.get("cache-control") ?? "";
  if (response.status === 200 && !response.headers.has("set-cookie") && response.body && /public/.test(cc) && /max-age=\d+/.test(cc)) {
    const [toClient, toCache] = response.body.tee();
    ctx.waitUntil(cache.put(key, new Response(toCache, { status: 200, headers: response.headers })));
    return withHeaders(new Response(toClient, response), { "x-lanna-cache": "MISS" });
  }
  return withHeaders(response, { "x-lanna-cache": "MISS" });
}

async function route(request, env, ctx) {
  // The built manual and release data (scripts/build-content.mjs) are read through the ASSETS binding only.
  if (new URL(request.url).pathname.startsWith("/_content/")) return new Response("Not found", { status: 404 });

  // The welcome video, in pieces (worker/asset-range.mjs). Before the Pi: it is this Worker's own file.
  if (new URL(request.url).pathname === RANGED_ASSET_PATH) return rangedAsset(request, env);

  const release = await handleReleaseRequest(request, env);
  if (release) return withHeaders(release, { "x-lanna-served-by": "worker", "x-lanna-cache": "BYPASS" });

  const report = await handleCspReport(request);
  if (report) return withHeaders(report, { "x-lanna-served-by": "worker", "x-lanna-cache": "BYPASS" });

  const piStatus = await handlePiStatus(request, env);
  if (piStatus) return withHeaders(piStatus, { "x-lanna-served-by": "worker", "x-lanna-cache": "BYPASS" });

  // Which shelter this host belongs to, as x-shelter-id (worker/shelter.mjs). Edge-cache keys are per URL, so per host.
  // The tag host (tg.<platform domain>, worker/tag-host.mjs) carries its shelter in the path, so it sets x-shelter-id itself and must not
  // go through the host lookup, which knows no shelter for it. It answers 404 to anything but a tag page and its photo.
  const tag = await handleTagHost(request, env);
  if (tag instanceof Response) return withHeaders(tag, { "x-lanna-served-by": "worker", "x-lanna-cache": "BYPASS" });
  request = tag && tag !== request ? tag : await withShelter(request, env);

  const url = new URL(request.url);
  // What the small program asks before it serves a saved photo (#phfst, worker/site-lock.mjs).
  if (request.method === "GET" && url.pathname === SITE_LOCK_PATH) return siteLockAnswer(request, env);
  // The shelter logo (#lgcch): Cloudflare never caches an extensionless path on its own, whatever Cache-Control says (it showed
  // cf-cache-status DYNAMIC at ~1.7 s a hit), so the Worker keeps it, keyed by the full URL (host + ?v=<file id>). It is served
  // signed out whether the site is open or locked, so it does NOT go through siteIsOpenForCache; it is one file, never page content.
  if (request.method === "GET" && url.pathname === "/api/shelter-logo") return serveLogo(request, url, env, ctx);
  // Never served from or stored in the edge cache unless the EFFECTIVE state is open: the more closed of the deployment floor
  // (env.PUBLIC_SITE) and the shelter's own setting (x-public-site, #wbsof). Reading only the header let the holding page be
  // stored while the floor was locked, to be served after it lifted (#wbcch). See worker/cache-guard.mjs.
  const cacheable = isCacheable(request, url) && siteIsOpenForCache(request, env);
  if (!cacheable) {
    return withHeaders(await serve(request, env, ctx), { "x-lanna-cache": "BYPASS" });
  }

  const cache = caches.default;
  const key = cacheKeyFor(request, url);
  const hit = await cache.match(key);
  if (hit) {
    // Hand the browser the caching policy the app chose, not the edge TTL.
    const out = withHeaders(hit, {
      "x-lanna-cache": "HIT",
      "cache-control": hit.headers.get("x-lanna-origin-cache-control") ?? "private, no-store",
    });
    out.headers.delete("x-lanna-origin-cache-control");
    return out;
  }

  const response = await serve(request, env, ctx);
  // Only a complete, cookie-free success is worth keeping; Next marks its
  // dynamic pages no-store for the browser, so the stored copy carries
  // its own edge TTL while the browser keeps re-asking.
  if (response.status === 200 && !response.headers.has("set-cookie") && response.body) {
    const [toClient, toCache] = response.body.tee();
    const stored = new Response(toCache, { status: 200, headers: response.headers });
    stored.headers.set("x-lanna-origin-cache-control", response.headers.get("cache-control") ?? "private, no-store");
    stored.headers.set("cache-control", `public, max-age=${CACHE_TTL_SECONDS}`);
    stored.headers.delete("x-lanna-cache");
    ctx.waitUntil(cache.put(key, stored));
    return withHeaders(new Response(toClient, response), { "x-lanna-cache": "MISS" });
  }
  return withHeaders(response, { "x-lanna-cache": "MISS" });
}

const worker = {
  // Every response, whichever path made it (edge cache, Pi, Worker render),
  // leaves with the security headers (worker/security-headers.mjs).
  async fetch(request, env, ctx) {
    return withSecurityHeaders(await route(request, env, ctx));
  },

  // Mail for bills.<shelter key>@ (#vmail): Cloudflare Email Routing rules name this Worker. worker/bills-email.mjs.
  async email(message, env, ctx) {
    await handleBillsEmail(message, env, (request) => serve(request, env, ctx));
  },

  // The status alert run (src/lib/status/alerts.ts), on the cron in
  // wrangler.jsonc. Handed straight to the Next handler in this Worker —
  // not to the Pi, and not through the edge cache — so the checks run with
  // this Worker's bindings, including the mail one. Off unless the
  // environment names its site in STATUS_ALERT_SITE: the links in the mail
  // point there, and an environment with no site has nothing to alert about.
  async scheduled(controller, env, ctx) {
    // The UAT refresh's own trigger (#uatrf): this tick runs the copy and NOTHING else, so it has the invocation's whole
    // subrequest budget and no other stage runs a second time (the once-a-day ones are gated on the first 15 minutes of an
    // hour, which the :07 tick also falls in). No heartbeat and no writer-run row on purpose: the run's progress is its
    // record, and a heartbeat from this trigger would keep "the alerts ran recently" green while the 15-minute one was dead.
    if (controller.cron === UAT_REFRESH_CRON) {
      const line = await runUatRefreshTick(env);
      (/^uat-refresh: (failed|refused)/.test(line) ? console.error : console.log)(line);
      return;
    }
    // First, before any guard: proof the trigger fired (worker/heartbeat.mjs). Never throws.
    // Every stage shares ONE invocation and so one subrequest budget (50 on the free plan). It is metered so the
    // heartbeat says what each stage spent, and so the late stages stand aside, saying so, rather than leave the
    // heartbeat's own write without a subrequest to make (#trcrn, worker/subrequests.mjs).
    const meter = meterSubrequests();
    try {
      await meter.run(async () => {
      const beat = await recordHeartbeat(env, controller.cron);
      meter.stage("heartbeat");
      const stages = [];
      try {
        stages.push(await runStatusAlerts(controller, env, ctx));
      } catch (err) {
        console.error(`status-alerts: ${err?.message ?? err}`);
        stages.push(`status-alerts: threw, ${err?.message ?? err}`);
      }
      meter.stage("status-alerts");
      // The merchandise shop's supplier email: once a day per shelter, on the first tick after 09:00 in the SHELTER'S zone (02:00 UTC for Thailand).
      await reportStage(env, "merch-supplier-emails", await runMerchSupplierEmails(env, ctx, controller), stages);
      meter.stage("merch");
      // #emhld t10: while a shelter's Drive is disconnected, its Admins are mailed the count and days left, once a day, at each shelter's own 09:00 (worker/morning.mjs).
      await reportStage(env, "holding-daily-notice", await runHoldingDailyNotice(env, ctx, controller), stages);
      // #dhlth t2: each shelter's total open reviews, stored once a day on the same 02:00 UTC tick. Closed and trial shelters are
      // counted too (the history must not have a hole when a shelter is paused). Reads and writes the database only.
      // writer-outside-db: no-archived-skip — database-only totals; a closed shelter's own queue sizes are still its own record
      await reportStage(env, "health-snapshot", await runHealthSnapshot(env, ctx, controller), stages);
      // #emhld t14: file held documents for any shelter whose Drive works again, on every tick (a cheap list when nothing waits).
      // writer-outside-db: no-archived-skip — files a shelter's own waiting documents into its own Drive; a closed shelter's held files are still its own and leave the platform's Drive once filed
      await reportStage(env, "holding-drain", await runHoldingDrain(env, ctx), stages);
      // The report-an-animal photo bucket clean-up (#6rkux): once a day, on the 20:00 UTC tick (03:00 in Thailand).
      // writer-outside-db: no-archived-skip — a retention purge still purges a closed shelter's expired photos (docs/decisions/2026-11-21-closed-shelter-jobs.md)
      await reportStage(env, "report-photo-retention", await runReportPhotoRetention(env, ctx, controller), stages);
      meter.stage("photo-retention");
      // The staged-upload sweep (#stgor): once a day, on the 21:00 UTC tick (04:00 in Thailand). REPORTS ONLY unless STAGED_SWEEP_REMOVE is "on".
      // writer-outside-db: no-archived-skip — housekeeping by file age; a closed shelter's abandoned staged uploads still free its Drive quota
      await reportStage(env, "staged-orphan-sweep", await runStagedOrphanSweep(env, ctx, controller), stages);
      meter.stage("staged-orphan-sweep");
      // The storage recount (#stpie): at night, one shelter a tick, read from its Drive folder. Ahead of the contended
      // stages so their budget cannot starve it; on the tick it runs they stand aside and go next.
      // writer-outside-db: no-archived-skip — reads Drive and corrects that shelter's size ledger; the route skips closed shelters
      await reportStage(env, "storage-recount", await runStorageRecount(env, ctx, controller, meter.left), stages);
      meter.stage("storage-recount");
      // The monthly full storage count and link check (#stkjb t7): one request to the Pi, at 02:00 Bangkok, on every night
      // until a run this month has finished there (worker/monthly-check.mjs). Two subrequests; the Pi's run is not metered.
      // writer-outside-db: no-archived-skip — only asks the Pi to start; the Pi's recount and link check skip closed shelters
      stages.push(meter.left < 3 ? "monthly-full-check: stood aside, too little subrequest budget left" : await runMonthlyTrigger(env, controller.scheduledTime ?? Date.now()));
      meter.stage("monthly-full-check");
      // The trial soft expiry (#sndpt): mails the product administrators once when a trial's end date passes. Deletes nothing,
      // and reports "failed" rather than "skipped" when a trial is due and cannot be mailed (worker/trial-notice.mjs).
      await reportStage(env, "trial-expiry", await runTrialNotice(env), stages);
      meter.stage("trial-expiry");
      // A note part way through (#stkjb t8): if the run dies past here, the row says how far it got.
      await finishHeartbeat(env, beat, controller.cron, [...stages, `reached the contended stages at ${meter.used} of ${SUBREQUEST_LIMIT}; not finished`]);
      // What is left is contended by two groups: the calendar sweep, whose cost grows with the data, and translations
      // with label drafts. A fixed order starved the second group on every tick (#7dicq), so they ALTERNATE: whichever
      // goes second this tick goes first on the next. A group that stands aside on its second-place tick says so and
      // records no run (its turn is next tick); one with too little budget even going first is a real failure and is
      // recorded as one. docs/decisions/2026-11-30-cron-subrequest-budget.md
      const sweepFirst = sweepGoesFirst(controller.scheduledTime ?? Date.now(), controller.cron);
      stages.push(`order: ${sweepFirst ? "calendar-sweep" : "translations and label-drafts"} first this tick (they alternate)`);
      const spent = () => `subrequest budget spent (${meter.used} of ${SUBREQUEST_LIMIT})`;
      const sweep = async (first) => {
        // The shelter calendar's safety net: sends any vet visit that is out of date. Never throws.
        const line =
          meter.left <= 0
            ? `calendar-sweep: ${first ? `failed, ${spent()} even going first` : `stood aside, ${spent()}; goes first next tick`}`
            : await runCalendarSweep(env, ctx, first);
        await reportStage(env, "calendar-sweep", line, stages);
        meter.stage("calendar-sweep");
      };
      // A late stage starts only if what is left covers the most its own code can spend; "more than nothing" let it begin
      // on a sliver and spend the heartbeat's reserve (the 11:30 test tick of 2026-11-30 died that way or near it).
      const short = (need) => `too little subrequest budget left (${meter.left} after ${meter.used} of ${SUBREQUEST_LIMIT}, needs up to ${need})`;
      const writers = async (first) => {
        // Machine-drafted translations (worker/translations.mjs), after the alerts so they can never delay one.
        // runTranslations catches its own errors and returns them in its summary.
        const tNeed = translationsMaxSubrequests(env);
        if (meter.left < tNeed) {
          stages.push(`translations: ${first ? `skipped, ${short(tNeed)} even going first` : `stood aside, ${short(tNeed)}; goes first next tick`}`);
        } else {
          const t = await runTranslations(env);
          stages.push(`translations: drafted ${t.drafted}, failed ${t.failed}${t.note ? `, ${t.note}` : ""}`);
        }
        meter.stage("translations");
        // Labels: signs in as the machine login if one is configured, else does nothing. Its outcome is recorded (0408)
        // so a failure shows on System status and in the alert mail, not just in this log.
        // Its need includes its own run record, which the reserve also covers when it stands aside short going first.
        const lNeed = labelDraftsMaxSubrequests(env);
        if (meter.left < lNeed && !first) {
          stages.push(`label-drafts: stood aside, ${short(lNeed)}; goes first next tick`);
        } else {
          const labels = meter.left < lNeed ? { outcome: "failed", note: `skipped: ${short(lNeed)} even going first` } : await runLabelDrafts(env, { left: () => meter.left });
          stages.push(`label-drafts: ${labels.outcome}${labels.note ? `, ${labels.note}` : ""}`);
          await reportWriterRun(env, "label-drafts", labels);
        }
        meter.stage("label-drafts");
      };
      if (sweepFirst) {
        await sweep(true);
        await writers(false);
      } else {
        await writers(true);
        await sweep(false);
      }
      // The dead Drive link job (#dlnkc): last, so it spends only what nothing else needed. The route reads one shelter's
      // Drive changes since last time (#stkjb t6); the first time it asks about every id, over as many ticks as it takes.
      await reportStage(env, "drive-links", meter.left < DRIVE_LINKS_MIN ? `drive-links: stood aside, ${short(DRIVE_LINKS_MIN)}` : await runDriveLinks(env, ctx), stages);
      meter.stage("drive-links");
      stages.push(meter.summary());
      if (meter.used >= SUBREQUEST_LIMIT - SUBREQUEST_RESERVE) console.error(`scheduled: ${meter.summary()}`);
      await meter.exempt(() => finishHeartbeat(env, beat, controller.cron, stages));
      });
    } finally {
      meter.stop();
    }
  },
};

async function runCalendarSweep(env, ctx, first) {
  const missing = [!env.STATUS_ALERT_SITE && "STATUS_ALERT_SITE", !env.GOOGLE_CALENDAR_REFRESH_TOKEN && "GOOGLE_CALENDAR_REFRESH_TOKEN"].filter(Boolean);
  if (missing.length) {
    console.error(`calendar-sweep: skipped; not set: ${missing.join(", ")}`);
    return `calendar-sweep: skipped, not set: ${missing.join(", ")}`;
  }
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/calendar/sweep`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
    });
    const response = await openNext.fetch(request, env, ctx);
    const text = await response.text();
    const log = response.ok ? console.log : console.error;
    log(`calendar-sweep: ${response.status} ${text}`);
    // The route reads the same meter (src/lib/subrequest-budget.ts) and says when it stood aside or stopped early (#7dicq).
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      /* not JSON: judged by its status alone */
    }
    if (!response.ok) return answeredLine("calendar-sweep", response.status, text);
    if (response.ok && body?.standAside) {
      const why = `too little subrequest budget left to start (${body.left})`;
      return `calendar-sweep: ${first ? `failed, ${why} even going first` : `stood aside, ${why}; goes first next tick`}`;
    }
    // A visit whose save the database refused comes back every sweep, so it is a failed run, not a 200 (#stkjb).
    if (response.ok && body?.unsaved) {
      return `calendar-sweep: failed, ${body.unsaved} visit(s) could not be saved`;
    }
    if (response.ok && body?.budgetStopped) {
      return `calendar-sweep: ${response.status}, stopped for the subrequest budget, ${body.remaining} visit(s) wait for the next sweep`;
    }
    return `calendar-sweep: ${response.status}`;
  } catch (err) {
    console.error(`calendar-sweep: ${err?.message ?? err}`);
    return `calendar-sweep: failed, ${err?.message ?? err}`;
  }
}

/** Shelters, credentials, token, a listing page, the ledger and the date (src/lib/storage/recount.ts). */
const STORAGE_RECOUNT_MIN = 9;

async function runStorageRecount(env, ctx, controller, left) {
  if (!env.STATUS_ALERT_SITE) return "storage-recount: skipped, not set: STATUS_ALERT_SITE";
  const at = controller.scheduledTime ?? Date.now();
  // A failed zone read falls back to Thailand's night, for everyone.
  const night = await nightAtThisTick(env, at);
  if (night ? !night.length : !isNightIn(FALLBACK_ZONE, at)) return "storage-recount: not due";
  if (left < STORAGE_RECOUNT_MIN) return `storage-recount: stood aside, too little subrequest budget left (${left})`;
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/storage/recount`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`, "content-type": "application/json" },
      ...(night ? { body: JSON.stringify({ shelters: night }) } : {}),
    });
    const response = await openNext.fetch(request, env, ctx);
    const text = await response.text();
    const log = response.ok ? console.log : console.error;
    log(`storage-recount: ${response.status} ${text}`);
    if (!response.ok) return answeredLine("storage-recount", response.status, text);
    const body = JSON.parse(text);
    if (body.standAside) return `storage-recount: stood aside, needs ${body.need} subrequests, ${body.left} left`;
    if (!body.checked) return "storage-recount: not due";
    return `storage-recount: ${response.status}, ${body.files} files, added ${body.added}, resized ${body.resized}, removed ${body.removed}`;
  } catch (err) {
    console.error(`storage-recount: ${err?.message ?? err}`);
    return `storage-recount: failed, ${err?.message ?? err}`;
  }
}

/** The shelter list, a slice of ids, the credentials, a token, one batch and the save. */
const DRIVE_LINKS_MIN = 6;

async function runDriveLinks(env, ctx) {
  if (!env.STATUS_ALERT_SITE) return "drive-links: skipped, not set: STATUS_ALERT_SITE";
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/drive-links/check`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
    });
    const response = await openNext.fetch(request, env, ctx);
    const text = await response.text();
    const log = response.ok ? console.log : console.error;
    log(`drive-links: ${response.status} ${text}`);
    if (!response.ok) return answeredLine("drive-links", response.status, text);
    const body = JSON.parse(text);
    if (body.standAside) return `drive-links: stood aside, needs ${body.need} subrequests, ${body.left} left`;
    if (body.changes) return `drive-links: ${response.status}, read ${body.seen} change(s), dead ${body.dead}, off the ledger ${body.removed}${body.more ? ", more next tick" : ""}`;
    if (body.refused) return `drive-links: ${response.status}, could not use that shelter's Google account`;
    if (body.restarted) return `drive-links: ${response.status}, change token refused, starting again`;
    if (body.partial) return `drive-links: ${response.status}, part done, asked ${body.asked} so far, ${body.remaining} to go`;
    if (!body.checked) return "drive-links: not due";
    return `drive-links: ${response.status}, asked ${body.asked}, dead ${body.dead}, could not ask ${body.unasked}`;
  } catch (err) {
    console.error(`drive-links: ${err?.message ?? err}`);
    return `drive-links: failed, ${err?.message ?? err}`;
  }
}

/** Who runs at this tick, as the request to send: `{ run, headers, body }`. A failed zone read is the old fixed Thailand tick, for everyone. */
async function dueShelters(env, controller) {
  const scheduledMs = controller.scheduledTime ?? Date.now();
  const due = await dueAtThisTick(env, scheduledMs);
  if (!due) return { run: isThailandMorning(scheduledMs), headers: {}, body: {} };
  if (!due.shelters.length && !due.unowned) return { run: false };
  return {
    run: true,
    headers: { "content-type": "application/json" },
    body: { body: JSON.stringify({ shelters: due.shelters, unowned: due.unowned }) },
  };
}

async function runMerchSupplierEmails(env, ctx, controller) {
  // The cron fires every 15 minutes; the email is once a day per shelter, on the tick that is nine in the morning in THAT
  // shelter's zone (worker/morning.mjs). Thailand's is still the 02:00-02:14 UTC tick.
  if (!env.STATUS_ALERT_SITE) return "merch-supplier-emails: skipped, not set: STATUS_ALERT_SITE";
  const due = await dueShelters(env, controller);
  if (!due.run) return "merch-supplier-emails: not due";
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/merch/supplier-emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`, ...due.headers },
      ...due.body,
    });
    const response = await openNext.fetch(request, env, ctx);
    const log = response.ok ? console.log : console.error;
    const answer = await response.text();
    log(`merch-supplier-emails: ${response.status} ${answer}`);
    // A refusal's reason goes on the System status tile, not only the status number (#omail).
    return stagedSweepLine(response.status, answer, "merch-supplier-emails");
  } catch (err) {
    console.error(`merch-supplier-emails: ${err?.message ?? err}`);
    return `merch-supplier-emails: failed, ${err?.message ?? err}`;
  }
}

async function runHoldingDailyNotice(env, ctx, controller) {
  if (!env.STATUS_ALERT_SITE) return "holding-daily-notice: skipped, not set: STATUS_ALERT_SITE";
  const due = await dueShelters(env, controller);
  if (!due.run) return "holding-daily-notice: not due";
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/holding/daily-notice`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`, ...due.headers },
      ...due.body,
    });
    const response = await openNext.fetch(request, env, ctx);
    const log = response.ok ? console.log : console.error;
    const text = await response.text();
    log(`holding-daily-notice: ${response.status} ${text}`);
    return answeredLine("holding-daily-notice", response.status, text);
  } catch (err) {
    console.error(`holding-daily-notice: ${err?.message ?? err}`);
    return `holding-daily-notice: failed, ${err?.message ?? err}`;
  }
}

async function runHealthSnapshot(env, ctx, controller) {
  const at = new Date(controller.scheduledTime ?? Date.now());
  if (at.getUTCHours() !== 2 || at.getUTCMinutes() >= 15) return "health-snapshot: not due";
  if (!env.STATUS_ALERT_SITE) return "health-snapshot: skipped, not set: STATUS_ALERT_SITE";
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/health/snapshot`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
    });
    const response = await openNext.fetch(request, env, ctx);
    const log = response.ok ? console.log : console.error;
    const text = await response.text();
    log(`health-snapshot: ${response.status} ${text}`);
    return response.ok ? `health-snapshot: ${response.status}` : `health-snapshot: failed, ${answeredLine("", response.status, text).slice(2)}`;
  } catch (err) {
    console.error(`health-snapshot: ${err?.message ?? err}`);
    return `health-snapshot: failed, ${err?.message ?? err}`;
  }
}

async function runHoldingDrain(env, ctx) {
  if (!env.STATUS_ALERT_SITE) return "holding-drain: skipped, not set: STATUS_ALERT_SITE";
  const auth = { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` };
  try {
    const list = await openNext.fetch(new Request(`${env.STATUS_ALERT_SITE}/api/holding/waiting`, { method: "POST", headers: auth }), env, ctx);
    if (!list.ok) return `holding-drain: failed, waiting list ${list.status}`;
    const { shelters = [] } = await list.json();
    if (!shelters.length) return "holding-drain: 200 nothing waiting";
    const answers = [];
    // Each shelter in turn, on a request that carries its id, so the Drive client acts as that shelter (as the email intake does).
    for (const id of shelters.slice(0, 20)) {
      const res = await openNext.fetch(new Request(`${env.STATUS_ALERT_SITE}/api/holding/drain`, { method: "POST", headers: { ...auth, "x-shelter-id": id } }), env, ctx);
      answers.push({ id, status: res.status, text: await res.text() });
    }
    console.log(`holding-drain: ${answers.map((a) => `${a.id.slice(0, 8)}=${a.status} ${a.text.slice(0, 160)}`).join(" | ")}`);
    return drainLine(answers);
  } catch (err) {
    console.error(`holding-drain: ${err?.message ?? err}`);
    return `holding-drain: failed, ${err?.message ?? err}`;
  }
}

async function runReportPhotoRetention(env, ctx, controller) {
  const at = new Date(controller.scheduledTime ?? Date.now());
  // The cron fires every 15 minutes; the clean-up lists a bucket, so only the 20:00-20:14 UTC tick runs it.
  if (at.getUTCHours() !== 20 || at.getUTCMinutes() >= 15) return "report-photo-retention: not due";
  if (!env.STATUS_ALERT_SITE) return "report-photo-retention: skipped, not set: STATUS_ALERT_SITE";
  try {
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/animal-reports/photo-retention`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
    });
    const response = await openNext.fetch(request, env, ctx);
    const log = response.ok ? console.log : console.error;
    const text = await response.text();
    log(`report-photo-retention: ${response.status} ${text}`);
    return answeredLine("report-photo-retention", response.status, text);
  } catch (err) {
    console.error(`report-photo-retention: ${err?.message ?? err}`);
    return `report-photo-retention: failed, ${err?.message ?? err}`;
  }
}

async function runStagedOrphanSweep(env, ctx, controller) {
  const at = new Date(controller.scheduledTime ?? Date.now());
  // Nothing older than a month changes in fifteen minutes, and the sweep lists Drive: one tick a day is plenty.
  if (at.getUTCHours() !== 21 || at.getUTCMinutes() >= 15) return "staged-orphan-sweep: not due";
  if (!env.STATUS_ALERT_SITE) return "staged-orphan-sweep: skipped, not set: STATUS_ALERT_SITE";
  try {
    const remove = env.STAGED_SWEEP_REMOVE === "on" ? "?remove=1" : "";
    const request = new Request(`${env.STATUS_ALERT_SITE}/api/uploads/staged-sweep${remove}`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
    });
    const response = await openNext.fetch(request, env, ctx);
    const log = response.ok ? console.log : console.error;
    const body = await response.text();
    log(`staged-orphan-sweep: ${response.status} ${body}`);
    return stagedSweepLine(response.status, body);
  } catch (err) {
    console.error(`staged-orphan-sweep: ${err?.message ?? err}`);
    return `staged-orphan-sweep: failed, ${err?.message ?? err}`;
  }
}

async function runStatusAlerts(controller, env, ctx) {
  if (!env.STATUS_ALERT_SITE) {
    console.error("status-alerts: skipped; not set: STATUS_ALERT_SITE");
    return "status-alerts: skipped, not set: STATUS_ALERT_SITE";
  }
  const request = new Request(`${env.STATUS_ALERT_SITE}/api/status/alerts`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY ?? ""}` },
  });
  const response = await openNext.fetch(request, env, ctx);
  const body = await response.text();
  // The Worker's logs are where a run that could not remember shows first.
  const log = response.ok ? console.log : console.error;
  log(`status-alerts: ${controller.cron} → ${response.status} ${body}`);
  return answeredLine("status-alerts", response.status, body);
}

export default worker;
