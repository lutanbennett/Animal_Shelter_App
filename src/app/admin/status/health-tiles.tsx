import type { ReactNode } from "react";
import { backupTileCase } from "@/lib/status/backup-tile";
import Link from "@/components/Link";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { formatDate, formatDateTime, shelterDayOf } from "@/lib/format";
import type { getT } from "@/lib/i18n/get-t";
import { checkCalendar, type PendingVisit } from "@/lib/clinics/calendar-sync";
import { isSweepQuiet } from "@/lib/clinics/calendar-quiet";
import { getDriveClient } from "@/lib/google/drive";
import { createClient } from "@/lib/supabase/server";
import { getHealthReport, type CredentialFacts, type PiJobFacts, type UpsFacts } from "@/lib/status/health";
import { type CheckResult, type CheckState, runCheck } from "@/lib/status/run";
import { CHECK_SCOPE } from "@/lib/status/scope";
import type { HealthCheckKey } from "@/lib/status/health";
import { MIRROR_WARN_AFTER_HOURS } from "@/lib/status/pi-jobs";

export type Audience = "shelter" | "platform";
const forPlatform = (audience: Audience, key: HealthCheckKey) => audience === "platform" && CHECK_SCOPE[key].scope !== "shelter";

type T = Awaited<ReturnType<typeof getT>>["t"];
type Locale = Awaited<ReturnType<typeof getT>>["locale"];

/**
 * The System status health tiles, drawn for one AUDIENCE (#stspl): a shelter's /admin/status shows only what that
 * shelter can act on; /platform shows the plumbing. Which tile is whose is src/lib/status/scope.ts, the one place the
 * page, the Home Assistant feed and the alert mail all read. Moved out of the page so both pages draw the same tiles.
 */
const STATE_STYLES: Record<CheckState, { box: string; dot: string; label: string }> = {
  ok: { box: "border-success/40", dot: "bg-success", label: "text-success" },
  warn: { box: "border-warning/60 bg-warning/5", dot: "bg-warning", label: "text-warning" },
  fail: { box: "border-danger/50 bg-danger/5", dot: "bg-danger", label: "text-danger" },
  off: { box: "border-border", dot: "bg-muted", label: "text-muted" },
};

export function Tile({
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
const gb = (bytes: number) => (bytes / 1e9).toFixed(1);

function PiJobReading({ t, locale, which, result }: { t: T; locale: Locale; which: "driveMirror" | "spareClone"; result: CheckResult<PiJobFacts> }) {
  const x = t.admin.status.tiles[which];
  const f = result.facts;
  if (!f) return <p>{x.garbled}</p>;
  if (f.unreadable) return <p>{x[f.unreadable]}</p>;
  const hours = f.ageHours;
  const age = hours === null ? null : hours >= 48 ? t.admin.status.tiles.daysAgo({ days: Math.floor(hours / 24) }) : hours < 1 ? t.admin.status.tiles.lessThanHour : t.admin.status.tiles.hoursAgo({ hours: Math.round(hours) });
  const mirror = which === "driveMirror" ? t.admin.status.tiles.driveMirror : null;
  // #pigrw: a full disk turns the tile amber or red on a fresh copy, so the copy's own words go by its age then.
  const fresh = mirror && f.disk && f.disk.state !== "ok" ? hours !== null && hours <= MIRROR_WARN_AFTER_HOURS : result.state === "ok";
  return (
    <>
      <p>
        {f.lastSuccess && age
          ? (fresh ? x.ok : x.stale)({ time: formatDateTime(f.lastSuccess, locale), age })
          : x.never}
      </p>
      {f.lastAttempt && f.result !== "ok" && (
        <p className="text-muted">{x.lastAttempt({ time: formatDateTime(f.lastAttempt, locale), result: f.result ?? "?" })}</p>
      )}
      {mirror && f.counts && (
        <p className="text-muted">{mirror.counts({ new: f.counts.new ?? 0, changed: f.counts.changed ?? 0, failed: f.counts.failed ?? 0 })}</p>
      )}
      {mirror && f.disk && (
        <p className={f.disk.state === "ok" ? "text-muted" : "font-medium"}>
          {(f.disk.state === "fail" ? mirror.diskFull : f.disk.state === "warn" ? mirror.diskFilling : mirror.disk)({ percent: f.disk.percentUsed })}
          {f.disk.mirrorBytes !== null && f.disk.freeBytes !== null && ` ${mirror.diskSizes({ held: gb(f.disk.mirrorBytes), free: gb(f.disk.freeBytes) })}`}
          {f.disk.daysLeft !== null && f.disk.state !== "ok" && ` ${mirror.diskDaysLeft({ days: f.disk.daysLeft })}`}
        </p>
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

/**
 * The shelter's own half of the Drive mirror (#stspl): was THIS shelter's Drive copied last night. Its state is the
 * shelter's row from the mirror's status.json, never the mirror as a whole (that is the platform's tile).
 */
function MirrorShelterTile({ t, locale, result, shelterKey }: { t: T; locale: Locale; result: CheckResult<PiJobFacts>; shelterKey: string | null }) {
  const x = t.admin.status.tiles.mirrorShelter;
  const mine = shelterKey ? result.facts?.shelters?.[shelterKey] : undefined;
  const mineResult: CheckResult<unknown> = { state: mine?.state ?? "off", checkedAt: result.checkedAt, durationMs: result.durationMs };
  const hours = mine?.ageHours ?? null;
  const tl = t.admin.status.tiles;
  const age = hours === null ? null : hours >= 48 ? tl.daysAgo({ days: Math.floor(hours / 24) }) : hours < 1 ? tl.lessThanHour : tl.hoursAgo({ hours: Math.round(hours) });
  return (
    <Tile title={x.title} result={mineResult} t={t} locale={locale}>
      <p>
        {!mine
          ? x.unknown
          : mine.state === "off"
            ? x.notConnected
            : mine.lastSuccess && age
              ? (mine.state === "ok" ? x.ok : x.stale)({ time: formatDateTime(mine.lastSuccess, locale), age })
              : x.never}
      </p>
    </Tile>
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
const formatSize = (bytes: number) => (bytes >= GB ? formatGb(bytes) : bytes >= 1024 ** 2 ? `${Math.round(bytes / 1024 ** 2)} MB` : `${Math.ceil(bytes / 1024)} KB`);
const formatGb = (bytes: number) => `${(bytes / GB).toLocaleString("en", { maximumFractionDigits: bytes >= 100 * GB ? 0 : 1 })} GB`;

/** What the last nightly check found dead in Drive (#dlnkc, 0555), on whichever Drive space tile is drawn. */
async function DeadLinks({ t, locale }: { t: T; locale: Locale }) {
  const x = t.admin.status.tiles.driveSpace;
  const supabase = await createClient();
  const [check, dead] = await Promise.all([
    supabase.from("drive_link_checks").select("checked_at").maybeSingle(),
    supabase.from("drive_dead_links").select("id", { count: "exact", head: true }),
  ]);
  if (check.error || dead.error) return <p className="text-xs text-danger">{x.deadUnread}</p>;
  return (
    <p>
      {check.data ? x.dead({ count: dead.count ?? 0, date: formatDateTime(check.data.checked_at, locale) }) : x.deadNotChecked}{" "}
      <Link href="/management/drive-links" className="font-medium text-primary hover:underline">
        {x.deadOpen}
      </Link>
    </p>
  );
}

type StorageUsage = { on_platform: boolean; allocation_bytes: number; used_bytes: number; added_30d_bytes: number; counted_at: string | null };

/**
 * A shelter on the platform's storage (#shqta): its own recorded bytes against its own allocation, never the whole
 * account. A gauge for a conversation, not a limit: nothing reads it when uploading, and it raises no alert email.
 */
async function AllocationTile({ t, locale, usage }: { t: T; locale: Locale; usage: StorageUsage }) {
  const x = t.admin.status.tiles.driveSpace;
  const supabase = await createClient();
  const { data: rows } = await supabase.rpc("storage_breakdown");
  const top = ((rows ?? []) as { area: keyof typeof t.management.files.areas; year: number; size_bytes: number }[]).slice(0, 5);
  const result = await runCheck(async () => {
    const percent = Math.round((usage.used_bytes / usage.allocation_bytes) * 100);
    return {
      state: percent >= 95 ? ("fail" as const) : percent >= 80 ? ("warn" as const) : ("ok" as const),
      error: percent >= 100 ? x.overAllocation : percent >= 80 ? x.nearAllocation : undefined,
      facts: { percent },
    };
  });
  return (
    <Tile title={x.title} result={result} t={t} locale={locale}>
      <p>{x.allocation({ used: formatSize(usage.used_bytes), allocation: formatSize(usage.allocation_bytes), percent: result.facts?.percent ?? 0 })}</p>
      <p>{x.recent({ added: formatSize(usage.added_30d_bytes) })}</p>
      {top.length > 0 && (
        <>
          <p className="font-medium">{x.largest}</p>
          <ul className="list-disc pl-5">
            {top.map((r) => (
              <li key={`${r.area}-${r.year}`}>
                {t.management.files.areas[r.area]} {r.year}: {formatSize(r.size_bytes)}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs text-muted">{usage.counted_at ? x.counted({ date: formatDate(shelterDayOf(usage.counted_at), locale) }) : x.notCounted}</p>
      <p className="text-xs text-muted">{x.drift}</p>
      <DeadLinks t={t} locale={locale} />
    </Tile>
  );
}

/** How full the shelter's Drive is, so the 1 TB that videos fill is watched. Its own check, like the calendar's: a full disk is amber at 80% and red at 95%, but never raises an alert email. */
async function DriveSpaceTile({ t, locale }: { t: T; locale: Locale }) {
  const x = t.admin.status.tiles.driveSpace;
  const supabase = await createClient();
  const { data: rows } = await supabase.rpc("storage_usage");
  const own = (rows as StorageUsage[] | null)?.[0];
  if (own?.on_platform) return <AllocationTile t={t} locale={locale} usage={own} />;
  const result = await runCheck(async () => {
    // The query failing must not fall through to the whole account's figures.
    if (!own) throw new Error(x.unknownStorage);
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
      <DeadLinks t={t} locale={locale} />
    </Tile>
  );
}

export async function Health({
  t,
  locale,
  canVisits = false,
  audience,
  shelterKey,
}: {
  t: T;
  locale: Locale;
  canVisits?: boolean;
  audience: Audience;
  /** The shelter whose half of a `both` check the shelter page shows (shelters.key). */
  shelterKey?: string | null;
}) {
  const r = await getHealthReport();
  // A `both` check is drawn whole on the platform and as its shelter half (MirrorShelterTile) on the shelter page.
  const show = (key: HealthCheckKey) => (audience === "platform" ? CHECK_SCOPE[key].scope === "platform" : CHECK_SCOPE[key].scope === "shelter");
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
      {show("database") && (
        <Tile title={x.database.title} result={r.database} t={t} locale={locale}>
          <p>
            {r.database.state === "fail" || !db
              ? x.database.fail
              : r.database.state === "warn"
                ? x.database.slow({ ms: db.latencyMs })
                : x.database.ok({ ms: db.latencyMs })}
          </p>
        </Tile>
      )}

      {show("drive") && (
        <Tile title={x.drive.title} result={r.drive} t={t} locale={locale}>
          <p>{r.drive.state === "ok" ? x.drive.ok : drive?.notConnected ? x.drive.notConnected : x.drive.failed}</p>
        </Tile>
      )}

      {audience === "shelter" && <DriveSpaceTile t={t} locale={locale} />}

      {audience === "shelter" && <CalendarTile t={t} locale={locale} canVisits={canVisits} />}

      {audience === "shelter" && <MirrorShelterTile t={t} locale={locale} result={r.driveMirror} shelterKey={shelterKey ?? null} />}

      {show("migrations") && (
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
      )}

      {show("release") && (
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
      )}

      {show("releaseMail") && (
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
      )}

      {show("backup") && (
        <Tile title={x.backup.title} result={r.backup} t={t} locale={locale}>
          <p>
            {(() => {
              const c = backupTileCase(r.backup.state, backup);
              return c === "ok" && backup?.newest
                ? x.backup.ok({ time: formatDateTime(backup.newest.createdAt, locale), age: ageText(t, backup.newest.ageDays), count: backup.count })
                : c === "stale" && backup?.newest
                  ? x.backup.stale({ age: ageText(t, backup.newest.ageDays) })
                  : c === "none"
                    ? x.backup.none
                    : c === "notReported"
                      ? x.backup.notReported
                      : x.backup.fail;
            })()}
          </p>
        </Tile>
      )}

      {show("origin") && (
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
      )}

      {show("ups") && (
        <Tile title={x.ups.title} result={r.ups} t={t} locale={locale}>
          <UpsReading t={t} facts={r.ups.facts} />
        </Tile>
      )}

      {forPlatform(audience, "driveMirror") && (
        <Tile title={x.driveMirror.title} result={r.driveMirror} t={t} locale={locale}>
          <PiJobReading t={t} locale={locale} which="driveMirror" result={r.driveMirror} />
        </Tile>
      )}

      {show("spareClone") && (
        <Tile title={x.spareClone.title} result={r.spareClone} t={t} locale={locale}>
          <PiJobReading t={t} locale={locale} which="spareClone" result={r.spareClone} />
        </Tile>
      )}

      {show("credentials") && (
        <Tile title={x.credentials.title} result={r.credentials} t={t} locale={locale}>
          <CredentialReading t={t} locale={locale} facts={r.credentials.facts} />
        </Tile>
      )}

      {show("cronJobs") && (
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
      )}
    </div>
  );
}

/**
 * Who is waiting for access, as a number and an age only: this page opens
 * at a normal sign-in, and names and email addresses stay behind the 2-step
 * step-up on Settings → Security (src/lib/auth/access-requests.ts). The link
 * goes there and the step-up comes first as usual.
 */
