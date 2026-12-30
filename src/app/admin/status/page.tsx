import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { actingShelterKey } from "@/lib/shelter-settings";
import { Suspense, type ReactNode } from "react";
import Link from "@/components/Link";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/get-t";
import { getWaitingAccessRequests } from "@/lib/status/access-requests";
import { loadCalendarChanges } from "@/lib/status/calendar-changes";
import { runCheck } from "@/lib/status/run";

import { Health, Tile } from "./health-tiles";
import { Alerts } from "./alert-tile";
import { AlertRecipients } from "./AlertRecipients";
import { saveAdminAlertMail } from "./actions";
import { adminAlertPeople } from "@/lib/google/shelter-drive-tokens";
import { WaitingTrend } from "./WaitingTrend";
import { USAGE_PERIODS, getUsageReport, parsePeriod, type UsagePeriod } from "@/lib/status/usage";
import { createClient } from "@/lib/supabase/server";
import { countStalePending } from "@/lib/photos/pending";
import { CheckNowButton } from "./CheckNowButton";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { canOpen, routeFor } from "@/lib/permissions/routes";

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
  // #stspl: which shelter this page is about, so the Drive mirror tile shows THIS shelter's copy (shelters.key).
  const shelterId = await actingShelterId();
  // Read with the service role (actingShelterKey): no login can read shelters (0382), so asking as the signed-in user
  // always answered null, and the mirror tile and the alert tile then could not tell which shelter they were for.
  const shelterKey = await actingShelterKey();

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
          <p className="text-sm text-muted">{s.subtitle}</p>
        </div>
        <CheckNowButton />
      </div>

      {/* #onelk: the one link to these pages (their hub tiles are off for whoever opens this page). Each is drawn by its own page's rule. */}
      <nav aria-label={s.title} className="flex flex-wrap gap-2">
        {["/management/drive-links", "/admin/held-files", "/admin/google-connection", "/admin/assistant"].map((path) => {
          const route = routeFor(path);
          if (!route || !canOpen(perms, route)) return null;
          return (
            <Link key={path} href={path} className="inline-flex min-h-11 items-center gap-2 rounded border border-border bg-surface px-3 py-1 text-sm font-medium text-primary hover:bg-surface-hover md:min-h-0">
              <route.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
              {route.label(t)}
            </Link>
          );
        })}
      </nav>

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
        <h2 className="text-lg font-semibold text-foreground">{t.review.graph.statusHeading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <WaitingTrend t={t} locale={locale} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.healthHeading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <Health t={t} locale={locale} canVisits={canVisits} audience="shelter" shelterKey={shelterKey} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">{s.alerts.heading}</h2>
        <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
          <Alerts t={t} locale={locale} audience={{ kind: "shelter", shelterId, shelterKey }} />
        </Suspense>
        {shelterId && (
          <Suspense fallback={<p className="text-sm text-muted">{s.checking}</p>}>
            <Recipients shelterId={shelterId} isAdmin={perms?.isAdmin === true} />
          </Suspense>
        )}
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

/** #almut: who the alerts above are mailed to. The page's gate is Admin only, and so is the save. */
async function Recipients({ shelterId, isAdmin }: { shelterId: string; isAdmin: boolean }) {
  return <AlertRecipients people={await adminAlertPeople(shelterId)} save={saveAdminAlertMail} canChange={isAdmin} />;
}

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
