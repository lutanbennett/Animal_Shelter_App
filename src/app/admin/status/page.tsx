import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import { getWaitingAccessRequests } from "@/lib/status/access-requests";
import { checkCalendar, type PendingVisit } from "@/lib/clinics/calendar-sync";
import { isSweepQuiet } from "@/lib/clinics/calendar-quiet";
import { getDriveClient } from "@/lib/google/drive";
import { loadCalendarChanges } from "@/lib/status/calendar-changes";
import { checkAlerts } from "@/lib/status/alerts";
import { getHealthReport, type CredentialFacts, type PiJobFacts, type UpsFacts } from "@/lib/status/health";
import { type CheckResult, type CheckState, runCheck } from "@/lib/status/run";
import { USAGE_PERIODS, getUsageReport, parsePeriod, type UsagePeriod } from "@/lib/status/usage";
import { createClient } from "@/lib/supabase/server";
import { countStalePending } from "@/lib/photos/pending";
import { CheckNowButton } from "./CheckNowButton";
import { renderedBy } from "@/lib/status/runtime";
import { AlertActions } from "./AlertActions";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Locale = Awaited<ReturnType<typeof getT>>["locale"];

/**
 * Settings → System status: is everything working, and how much is the app
 * used. Read-only. The checks live in src/lib/status/ as small functions
 * (so a later "alert me" can reuse them); this page only lays them out.
 *
 * Admin only (no card, no activity: Lutan, 2026-11-17), checked here and not just by the Settings tile that links to
 * it — the page names where secrets live and what's misconfigured.
 */
export default async function SystemStatusPage(props: PageProps<"/admin/status">) {
  await requireAdminUser();
  const perms = await loadPermissions();
  const canVisits = can(perms, "medical.visits", "read");
  const canApprove = can(perms, "photos.approve");
  const { t, locale } = await getT();
  const s = t.admin.status;
  const days = parsePeriod((await props.searchParams).days);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
          <p className="text-sm text-muted">{s.subtitle}</p>
        </div>
        <CheckNowButton />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.accessRequests.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <AccessRequests t={t} locale={locale} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.calendarChanges.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <CalendarChanges t={t} locale={locale} canVisits={canVisits} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.unassignedPhotos.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <UnassignedPhotos t={t} locale={locale} canApprove={canApprove} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.healthHeading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <Health t={t} locale={locale} canVisits={canVisits} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.alerts.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <Alerts t={t} locale={locale} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">{s.usageHeading}</h2>
          <nav aria-label={s.periodLabel} className="flex gap-1">
            {USAGE_PERIODS.map((p) => (
              <Link
                key={p}
                href={`/admin/status?days=${p}`}
                aria-current={p === days ? "page" : undefined}
                className={
                  p === days
                    ? "inline-flex min-h-11 items-center rounded bg-primary px-3 py-1 text-sm font-medium text-primary-foreground md:min-h-0"
                    : "inline-flex min-h-11 items-center rounded border border-border px-3 py-1 text-sm text-foreground hover:bg-surface-hover md:min-h-0"
                }
              >
                {s.periodDays({ days: p })}
              </Link>
            ))}
          </nav>
        </div>
        <Suspense key={days} fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <Usage t={t} locale={locale} days={days} isAdmin={true} />
        </Suspense>
      </section>
    </main>
  );
}

const STATE_STYLES: Record<CheckState, { box: string; dot: string; label: string }> = {
  ok: { box: "border-success/40", dot: "bg-success", label: "text-success" },
  warn: { box: "border-warning/60 bg-warning/5", dot: "bg-warning", label: "text-warning" },
  fail: { box: "border-danger/50 bg-danger/5", dot: "bg-danger", label: "text-danger" },
  off: { box: "border-border", dot: "bg-muted", label: "text-muted" },
};

function Tile({
  title,
  result,
  t,
  locale,
  children,
}: {
  title: string;
  result: CheckResult<unknown>;
  t: T;
  locale: Locale;
  children?: ReactNode;
}) {
  const style = STATE_STYLES[result.state];
  return (
    <div className={`flex flex-col gap-2 rounded border bg-surface p-4 ${style.box}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-foreground">{title}</h3>
        <span className={`flex shrink-0 items-center gap-1.5 text-xs font-medium ${style.label}`}>
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
          {t.admin.status.states[result.state]}
        </span>
      </div>
      <div className="flex flex-col gap-1 text-sm text-foreground">{children}</div>
      {result.error && result.state !== "ok" && (
        <p className="break-words rounded bg-background px-2 py-1 font-mono text-xs text-muted">{result.error}</p>
      )}
      <p className="mt-auto text-xs text-muted">
        {t.admin.status.checkedAt({ time: formatDateTime(result.checkedAt, locale) })} · {result.durationMs} ms
      </p>
    </div>
  );
}

/**
 * The UPS tile's words. Only the four readings this unit reports truthfully
 * (src/lib/status/ups.ts); the runtime is always labelled as the unit's own
 * estimate, never as a measured figure.
 */
function UpsReading({ t, facts }: { t: T; facts: UpsFacts | undefined }) {
  const x = t.admin.status.tiles.ups;
  if (!facts || facts.unreadable === "notOnPi") return <p>{facts ? x.notOnPi : x.unreadable}</p>;
  if (facts.unreadable) return <p>{x.unreadable}</p>;
  const flags = (facts.status ?? "").split(/\s+/);
  const v = {
    charge: facts.charge ?? x.unknown,
    voltage: facts.voltage ?? x.unknown,
    status: facts.status ?? x.unknown,
  };
  return (
    <>
      <p>{flags.includes("OB") ? x.onBattery(v) : flags.includes("OL") ? x.onMains(v) : x.other(v)}</p>
      {facts.runtimeEstimateSeconds !== null && (
        <p className="text-muted">{x.estimate({ minutes: Math.round(facts.runtimeEstimateSeconds / 60) })}</p>
      )}
    </>
  );
}

/**
 * The Pi's own two jobs (src/lib/status/pi-jobs.ts). The age of the last
 * success leads, because a job that has stopped altogether cannot change it;
 * the last attempt is shown under it whenever it did not say "ok".
 */
function PiJobReading({ t, locale, which, result }: { t: T; locale: Locale; which: "driveMirror" | "spareClone"; result: CheckResult<PiJobFacts> }) {
  const x = t.admin.status.tiles[which];
  const f = result.facts;
  if (!f) return <p>{x.garbled}</p>;
  if (f.unreadable) return <p>{x[f.unreadable]}</p>;
  const hours = f.ageHours;
  const age = hours === null ? null : hours >= 48 ? t.admin.status.tiles.daysAgo({ days: Math.floor(hours / 24) }) : hours < 1 ? t.admin.status.tiles.lessThanHour : t.admin.status.tiles.hoursAgo({ hours: Math.round(hours) });
  const mirror = which === "driveMirror" ? t.admin.status.tiles.driveMirror : null;
  return (
    <>
      <p>
        {f.lastSuccess && age
          ? (result.state === "ok" ? x.ok : x.stale)({ time: formatDateTime(f.lastSuccess, locale), age })
          : x.never}
      </p>
      {f.lastAttempt && f.result !== "ok" && (
        <p className="text-muted">{x.lastAttempt({ time: formatDateTime(f.lastAttempt, locale), result: f.result ?? "?" })}</p>
      )}
      {mirror && f.counts && (
        <p className="text-muted">{mirror.counts({ new: f.counts.new ?? 0, changed: f.counts.changed ?? 0, failed: f.counts.failed ?? 0 })}</p>
      )}
      {mirror && f.shelterFolders && f.shelterFolders.length > 0 && (
        <p className="text-muted">{mirror.shelters({ list: f.shelterFolders.join(", ") })}</p>
      )}
    </>
  );
}

/** Credential expiry (src/lib/status/credentials.ts): one line per token, by its setting NAME, never its value. */
function CredentialReading({ t, locale, facts }: { t: T; locale: Locale; facts: CredentialFacts | undefined }) {
  const x = t.admin.status.tiles.credentials;
  const list = facts?.credentials ?? [];
  return (
    <>
      {list.length === 0 ? <p>{x.none}</p> : list.map((c) => (
        <p key={c.name}>
          {c.status === "unreachable"
            ? x.unreachable({ name: c.name })
            : c.status !== "active"
              ? x.dead({ name: c.name, status: c.status })
              : c.expiresOn
                ? x.dated({ name: c.name, date: formatDate(c.expiresOn, locale), days: c.daysLeft ?? "?" })
                : x.active({ name: c.name })}
        </p>
      ))}
      <p className="text-muted">{x.scope}</p>
    </>
  );
}

function ageText(t: T, ageDays: number) {
  const b = t.admin.status.tiles.backup;
  return ageDays < 1 ? b.ageToday : b.ageDays({ days: Math.floor(ageDays) });
}

/** Beside the Drive tile: token works, calendar reachable, visits waiting. Its own check, so an unset calendar never raises an alert. */
async function CalendarTile({ t, locale, canVisits = false }: { t: T; locale: Locale; canVisits?: boolean }) {
  const x = t.admin.status.tiles.calendar;
  const result = await runCheck(async () => {
    const c = await checkCalendar(await actingShelterId());
    const none = { visits: [] as PendingVisit[], lastSweepAt: null as string | null, quiet: false };
    if (c.state === "off") return { state: "off" as const, facts: none };
    // No sweep for a while means nothing is being retried, whatever the visits say.
    const quiet = isSweepQuiet(c.lastSweepAt);
    if (c.state === "fail") return { state: "fail" as const, error: c.error, facts: { visits: c.visits, lastSweepAt: c.lastSweepAt, quiet } };
    // A visit carrying an error is failing, not waiting: say so, and show the error under it.
    const failing = c.visits.filter((v) => v.error).length;
    return {
      state: failing > 0 || quiet ? ("fail" as const) : c.visits.length > 0 ? ("warn" as const) : ("ok" as const),
      facts: { visits: c.visits, lastSweepAt: c.lastSweepAt, quiet },
    };
  });
  const visits = result.facts?.visits ?? [];
  const failing = visits.filter((v) => v.error).length;
  const quiet = result.facts?.quiet ?? false;
  return (
    <Tile title={x.title} result={result} t={t} locale={locale}>
      <p>
        {result.state === "off"
          ? x.off
          : result.error
            ? x.failed({ unsynced: visits.length })
            : failing > 0
              ? x.failing({ count: failing })
              : x.ok({ unsynced: visits.length })}
      </p>
      {quiet && result.state !== "off" && (
        <p className="font-medium text-danger">
          {result.facts?.lastSweepAt ? x.sweepQuiet({ time: formatDateTime(result.facts.lastSweepAt, locale) }) : x.sweepNever}
        </p>
      )}
      {visits.length > 0 && (
        <ul className="flex flex-col gap-1">
          {visits.map((v) => (
            <li key={v.id}>
              {canVisits ? (
                <Link href={`/clinic-visits/${v.id}`} className="font-medium text-primary hover:underline">
                  {formatDate(v.appointmentDate, locale)} · {v.residentName ?? "?"}
                </Link>
              ) : (
                <span className="font-medium">
                  {formatDate(v.appointmentDate, locale)} · {v.residentName ?? "?"}
                </span>
              )}
              {v.past && <span className="text-muted"> ({x.past})</span>}
              {v.error && (
                <p className="break-words font-mono text-xs text-muted">
                  {x.lastError}: {v.error}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

const GB = 1024 ** 3;
const formatGb = (bytes: number) => `${(bytes / GB).toLocaleString("en", { maximumFractionDigits: bytes >= 100 * GB ? 0 : 1 })} GB`;

/** How full the shelter's Drive is, so the 1 TB that videos fill is watched. Its own check, like the calendar's: a full disk is amber at 80% and red at 95%, but never raises an alert email. */
async function DriveSpaceTile({ t, locale }: { t: T; locale: Locale }) {
  const x = t.admin.status.tiles.driveSpace;
  const result = await runCheck(async () => {
    const { usage, limit } = await getDriveClient().getStorageQuota();
    const percent = limit ? Math.round((usage / limit) * 100) : 0;
    return {
      state: percent >= 95 ? ("fail" as const) : percent >= 80 ? ("warn" as const) : ("ok" as const),
      error: percent >= 80 ? x.nearlyFull : undefined,
      facts: { usage, limit, percent },
    };
  });
  const f = result.facts;
  return (
    <Tile title={x.title} result={result} t={t} locale={locale}>
      <p>
        {!f
          ? x.failed
          : f.limit
            ? x.ok({ used: formatGb(f.usage), limit: formatGb(f.limit), percent: f.percent })
            : x.unlimited({ used: formatGb(f.usage) })}
      </p>
    </Tile>
  );
}

async function Health({ t, locale, canVisits = false }: { t: T; locale: Locale; canVisits?: boolean }) {
  const r = await getHealthReport();
  const x = t.admin.status.tiles;

  const db = r.database.facts;
  const drive = r.drive.facts;
  const mig = r.migrations.facts;
  const rel = r.release.facts;
  const mail = r.releaseMail.facts;
  const backup = r.backup.facts;
  const origin = r.origin.facts;
  const cron = r.cronJobs.facts;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={x.database.title} result={r.database} t={t} locale={locale}>
        <p>
          {r.database.state === "fail" || !db
            ? x.database.fail
            : r.database.state === "warn"
              ? x.database.slow({ ms: db.latencyMs })
              : x.database.ok({ ms: db.latencyMs })}
        </p>
      </Tile>

      <Tile title={x.drive.title} result={r.drive} t={t} locale={locale}>
        <p>{r.drive.state === "ok" ? x.drive.ok : drive?.notConnected ? x.drive.notConnected : x.drive.failed}</p>
      </Tile>

      <DriveSpaceTile t={t} locale={locale} />

      <CalendarTile t={t} locale={locale} canVisits={canVisits} />

      <Tile title={x.migrations.title} result={r.migrations} t={t} locale={locale}>
        {!mig ? (
          <p>{x.migrations.fail}</p>
        ) : (
          <>
            {mig.unapplied.length > 0 && (
              <p>{x.migrations.behind({ count: mig.unapplied.length, names: mig.unapplied.join(", ") })}</p>
            )}
            {mig.missingFile.length > 0 && (
              <p>{x.migrations.ahead({ count: mig.missingFile.length, names: mig.missingFile.join(", ") })}</p>
            )}
            {mig.unapplied.length === 0 && mig.missingFile.length === 0 && (
              <p>{x.migrations.ok({ expected: mig.expected })}</p>
            )}
          </>
        )}
      </Tile>

      <Tile title={x.release.title} result={r.release} t={t} locale={locale}>
        {rel && (
          <>
            <p>
              {x.release.version({ version: rel.version, title: rel.title, date: formatDate(rel.releasedOn, locale) })}
            </p>
            <p className="text-muted">
              {rel.deployedAt ? x.release.deployed({ time: formatDateTime(rel.deployedAt, locale) }) : x.release.notDeployed}
            </p>
            {rel.unreleased > 0 && <p className="text-muted">{x.release.unreleased({ count: rel.unreleased })}</p>}
            {r.release.state === "warn" && <p>{rel.tagProblem === "untagged" ? x.release.untagged : x.release.mismatch}</p>}
          </>
        )}
      </Tile>

      <Tile title={x.releaseMail.title} result={r.releaseMail} t={t} locale={locale}>
        <p>
          {r.releaseMail.state === "ok" && mail
            ? x.releaseMail.ok({ label: mail.label ?? "", from: mail.from ?? "" })
            : mail?.runtime === "unreachable"
              ? x.releaseMail.unreachable
              : mail?.runtime === "asked" && r.releaseMail.state === "warn"
                ? x.releaseMail.offLive
                : r.releaseMail.state === "off"
                  ? mail?.runtime === "worker"
                    ? x.releaseMail.offHere
                    : x.releaseMail.offElsewhere
                  : x.releaseMail.fail}
        </p>
      </Tile>

      <Tile title={x.backup.title} result={r.backup} t={t} locale={locale}>
        <p>
          {!backup
            ? x.backup.fail
            : !backup.newest
              ? r.backup.state === "off"
                ? x.backup.none
                : x.backup.fail
              : r.backup.state === "ok"
                ? x.backup.ok({
                    time: formatDateTime(backup.newest.createdAt, locale),
                    age: ageText(t, backup.newest.ageDays),
                    count: backup.count,
                  })
                : x.backup.stale({ age: ageText(t, backup.newest.ageDays) })}
        </p>
      </Tile>

      <Tile title={x.origin.title} result={r.origin} t={t} locale={locale}>
        <p>
          {origin?.drawnByPi
            ? x.origin.drawnByPi
            : !origin?.host
            ? x.origin.off
            : r.origin.state === "ok"
              ? x.origin.ok({ host: origin.host })
              : x.origin.fallback({ host: origin.host })}
        </p>
      </Tile>

      <Tile title={x.ups.title} result={r.ups} t={t} locale={locale}>
        <UpsReading t={t} facts={r.ups.facts} />
      </Tile>

      <Tile title={x.driveMirror.title} result={r.driveMirror} t={t} locale={locale}>
        <PiJobReading t={t} locale={locale} which="driveMirror" result={r.driveMirror} />
      </Tile>

      <Tile title={x.spareClone.title} result={r.spareClone} t={t} locale={locale}>
        <PiJobReading t={t} locale={locale} which="spareClone" result={r.spareClone} />
      </Tile>

      <Tile title={x.credentials.title} result={r.credentials} t={t} locale={locale}>
        <CredentialReading t={t} locale={locale} facts={r.credentials.facts} />
      </Tile>

      <Tile title={x.cronJobs.title} result={r.cronJobs} t={t} locale={locale}>
        {!cron ? (
          <p>{x.cronJobs.fail}</p>
        ) : (
          cron.jobs.map((j) => {
            const when = j.lastRanAt ? formatDateTime(j.lastRanAt, locale) : "";
            return <p key={j.name}>{j.problem === null ? x.cronJobs.ok({ name: j.name, when }) : x.cronJobs[j.problem]({ name: j.name, when })}</p>;
          })
        )}
      </Tile>
    </div>
  );
}

/**
 * Who is waiting for access, as a number and an age only: this page opens
 * at a normal sign-in, and names and email addresses stay behind the 2-step
 * step-up on Settings → Security (src/lib/auth/access-requests.ts). The link
 * goes there and the step-up comes first as usual.
 */
async function CalendarChanges({ t, locale, canVisits = false }: { t: T; locale: Locale; canVisits?: boolean }) {
  const c = t.admin.status.calendarChanges;
  const data = await loadCalendarChanges();
  if (!data) return <p className="text-sm text-muted">{c.fail}</p>;
  if (!data.length) return <p className="text-sm text-muted">{c.none}</p>;
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {data.map((v) => (
        <li key={v.id} className="rounded border border-border bg-surface p-3">
          {canVisits ? (
            <Link href={`/clinic-visits/${v.id}`} className="font-medium text-primary hover:underline">
              {v.residents?.name ?? "—"} · {v.clinics?.name ?? "—"} · {formatDate(v.appointment_date, locale)}
            </Link>
          ) : (
            <span className="font-medium">
              {v.residents?.name ?? "—"} · {v.clinics?.name ?? "—"} · {formatDate(v.appointment_date, locale)}
            </span>
          )}
          <p className="text-muted">
            {v.calendar_change_kind === "cancelled" ? c.cancelled : c.moved} · {formatDateTime(v.calendar_changed_at, locale)}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function AccessRequests({ t, locale }: { t: T; locale: Locale }) {
  const r = await getWaitingAccessRequests();
  const a = t.admin.status.accessRequests;
  const f = r.facts;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={a.title} result={r} t={t} locale={locale}>
        {!f ? (
          <p>{a.fail}</p>
        ) : f.count === 0 ? (
          <p>{a.none}</p>
        ) : (
          <>
            <p>{a.waiting({ count: f.count, age: f.oldestDays < 1 ? a.oldestToday : a.oldestDays({ days: f.oldestDays }) })}</p>
            <Link href="/admin/security" className="font-medium text-primary hover:underline">
              {a.review}
            </Link>
            <p className="text-xs text-muted">{a.how}</p>
          </>
        )}
      </Tile>
    </div>
  );
}

/**
 * Photos tagged to an enclosure that nobody has given a resident for more than 30 days (pending_photos, 0218), so
 * they do not pile up unseen. Read as the signed-in admin (RLS lets a login that may publish see the table). Amber
 * while any wait: it needs a person, nothing is broken. Not part of the health report, so no alert mail.
 */
async function UnassignedPhotos({ t, locale, canApprove = false }: { t: T; locale: Locale; canApprove?: boolean }) {
  const supabase = await createClient();
  const r = await runCheck(async () => {
    const stale = await countStalePending(supabase);
    if (stale.error) return { state: "fail" as const, error: stale.error };
    return { state: stale.count > 0 ? ("warn" as const) : ("ok" as const), facts: stale };
  }, 5_000);
  const a = t.admin.status.unassignedPhotos;
  const f = r.facts;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={a.title} result={r} t={t} locale={locale}>
        {!f ? (
          <p>{a.fail}</p>
        ) : f.count === 0 ? (
          <p>{a.none}</p>
        ) : (
          <>
            <p>{a.waiting({ count: f.count, age: a.oldestDays({ days: f.oldestDays }) })}</p>
            {canApprove && (
              <Link href="/photos/approve" className="font-medium text-primary hover:underline">
                {a.review}
              </Link>
            )}
          </>
        )}
      </Tile>
    </div>
  );
}

/**
 * Whether the alerts themselves are working: the schedule is running and
 * the last mail reached the admins (src/lib/status/alerts.ts). Read fresh,
 * not from the minute's cache, so a button press shows at once.
 */
async function Alerts({ t, locale }: { t: T; locale: Locale }) {
  const r = await runCheck(checkAlerts, 5_000);
  const a = t.admin.status.alerts;
  const f = r.facts;
  const titles = t.admin.status.tiles;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={a.title} result={r} t={t} locale={locale}>
        {!f ? (
          <p>{a.fail}</p>
        ) : (
          <>
            <p>
              {f.lastCronAt
                ? a.lastRun({ time: formatDateTime(f.lastCronAt, locale) })
                : f.scheduledHere
                  ? a.neverRun
                  : a.offHere}
            </p>
            {f.open.length > 0 && (
              <p className="text-danger">{a.open({ names: f.open.map((k) => titles[k].title).join(", ") })}</p>
            )}
            {f.lastMail && (
              <p className="text-muted">
                {a.lastMail({
                  time: formatDateTime(f.lastMail.at, locale),
                  kind: f.lastMail.trigger === "test" ? a.kindTest : a.kindAlert,
                  sent: f.lastMail.sent,
                  skipped: f.lastMail.skipped.length,
                })}
              </p>
            )}
            {f.pendingTest && (
              <p className="font-medium text-foreground">
                {a.testWaiting({ time: formatDateTime(f.pendingTest.at, locale), name: f.pendingTest.by ?? "" })}
              </p>
            )}
            {f.lastMail && f.lastMail.sent === 0 && (
              <p className="font-medium text-foreground">{renderedBy() === "pi" ? a.fixOnPi : a.fixHere}</p>
            )}
            <p className="text-xs text-muted">{a.how}</p>
          </>
        )}
        <AlertActions onPi={renderedBy() === "pi"} />
      </Tile>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

async function Usage({ t, locale, days, isAdmin }: { t: T; locale: Locale; days: UsagePeriod; isAdmin: boolean }) {
  const r = await getUsageReport(days);
  const u = t.admin.status.usage;
  const unavailable = <p className="text-muted">{t.admin.status.unavailable}</p>;

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Tile title={u.signIns.title} result={r.signIns} t={t} locale={locale}>
        {r.signIns.facts ? (
          <>
            <p>{u.signIns.value(r.signIns.facts)}</p>
            <p className="text-xs text-muted">{u.signIns.note}</p>
          </>
        ) : (
          unavailable
        )}
      </Tile>

      <Tile title={u.records.title} result={r.records} t={t} locale={locale}>
        {r.records.facts ? (
          <>
            <Figure label={u.records.residents} value={r.records.facts.residents} />
            <Figure label={u.records.vetVisits} value={r.records.facts.clinicVisits} />
            <Figure label={u.records.weights} value={r.records.facts.weights} />
            <Figure label={u.records.maintenanceJobs} value={r.records.facts.maintenanceJobs} />
          </>
        ) : (
          unavailable
        )}
      </Tile>

      <Tile title={u.uploads.title} result={r.uploads} t={t} locale={locale}>
        {r.uploads.facts ? <p>{u.uploads.value(r.uploads.facts)}</p> : unavailable}
      </Tile>

      <Tile title={u.assistant.title} result={r.assistant} t={t} locale={locale}>
        {r.assistant.facts ? (
          <>
            <p>{u.assistant.value(r.assistant.facts)}</p>
            <p>{u.assistant.couldNotHelp(r.assistant.facts)}</p>
            {/* The log is Admin only (no card), so the link is drawn only for an Admin: the page's own guard asks the same. */}
            {isAdmin && (
              <Link href="/admin/assistant" className="text-primary hover:underline">
                {u.assistant.openLog}
              </Link>
            )}
          </>
        ) : (
          unavailable
        )}
      </Tile>

      <Tile title={u.visitors.title} result={r.visitors} t={t} locale={locale}>
        {r.visitors.facts?.kind === "missing" ? (
          <p className="text-muted">
            {u.visitors.missing[r.visitors.facts.runtime]({
              names: r.visitors.facts.missing.join(", "),
              file: r.visitors.facts.file,
            })}
          </p>
        ) : r.visitors.facts ? (
          <>
            <p>
              {u.visitors.value({
                pageViews: r.visitors.facts.pageViews,
                visitors: r.visitors.facts.dailyVisitorsSummed,
              })}
            </p>
            <p className="text-xs text-muted">{u.visitors.note}</p>
          </>
        ) : (
          unavailable
        )}
      </Tile>
    </div>
  );
}
