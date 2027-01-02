"use client";

import { labelIn } from "@/lib/i18n/labels";
import type { Locale } from "@/lib/i18n/locales";
import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarClock, Camera, Plus, UserRound } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS, ENCLOSURE_ICONS } from "@/components/hub-icons";
import { useWriteCall } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { placeName } from "@/lib/enclosures/names";
import { addDaysIso, formatBaht, formatDate, todayIso } from "@/lib/format";
import type { EnclosureOption, ZoneOption } from "@/lib/enclosures/options";
import { ZoneDot, ZoneSelectFrame } from "@/components/ZoneName";
import type { MaintenanceJob } from "@/lib/maintenance/queries";
import {
  DUE_SOON_DAYS,
  DUE_TONE,
  MAINTENANCE_STATUSES,
  STATUS_TONE,
  dueState,
  maintenanceStatusLabel,
  type MaintenanceStatus,
} from "@/lib/maintenance/status";
import { setMaintenanceStatus } from "./actions";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 disabled:opacity-50";

/** The Completed column only shows this many days back unless asked for all. */
const RECENT_COMPLETED_DAYS = 30;
/** Filter value for jobs with no enclosure or zone (0635). */
const ELSEWHERE = "elsewhere";

type Filters = {
  zoneId: string | null;
  enclosureId: string | null;
  allCompleted: boolean;
  /** Only jobs the signed-in person is on the team of. */
  mine: boolean;
};

/**
 * The maintenance board. On a desktop it's a four-column Kanban — drag a
 * card to another column to change its status (native HTML5 drag and
 * drop; no library, and nothing to fall back to on touch since phones get
 * the other layout). Below the `md` breakpoint it's a single list with
 * status chips, and a tap opens the job page where the status buttons
 * live. Both read from the same filtered list, so the two layouts can't
 * disagree. On the phone each card also has a "Move job on" button: it
 * lists the other statuses, says in words what will happen, and calls the
 * same moveJob as the drag — a tap for the people who have no desktop.
 *
 * Colour: the column header says the status (grey / blue / yellow /
 * green); a card's left edge says urgency (red = overdue, orange = due
 * within DUE_SOON_DAYS). Completed jobs are never overdue.
 */
export function MaintenanceBoard({
  jobs,
  titles,
  zones,
  enclosures,
  canWrite,
  canMove,
  currentUserId,
  initialFilters,
}: {
  jobs: MaintenanceJob[];
  /** For the "my jobs" filter: who is looking. */
  currentUserId: string | null;
  /** Approved title translations by job id (0057); a card shows the reader's language. */
  titles: Record<string, { lang: Locale; text: string }>;
  zones: ZoneOption[];
  enclosures: EnclosureOption[];
  canWrite: boolean;
  /** maintenance.progress: drag a card, or use Move, to another status. */
  canMove: boolean;
  initialFilters: Filters;
}) {
  const { t, locale } = useI18n();
  const statusWrite = useWriteCall();
  const m = t.maintenance;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [driveWarning, setDriveWarning] = useState<string | null>(null);

  // A link straight to an enclosure (the hub's "View all") carries only
  // the enclosure id; its zone is filled in so the dependent dropdown reads
  // right.
  const [filters, setFilters] = useState<Filters>(() => ({
    ...initialFilters,
    zoneId:
      initialFilters.zoneId ??
      enclosures.find((e) => e.id === initialFilters.enclosureId)?.zoneId ??
      null,
  }));
  // Phone list only: which status chip is active (null = every open job).
  const [mobileStatus, setMobileStatus] = useState<MaintenanceStatus | null>(null);
  // Phone list only: the job whose "move on" choices are open.
  const [moving, setMoving] = useState<string | null>(null);
  const confirm = useConfirm();

  // A dropped card lands in its column at once; the server's rows replace
  // the optimistic copy when the refresh inside the same transition lands.
  const [rows, moveOptimistically] = useOptimistic(
    jobs,
    (current, move: { jobId: string; status: MaintenanceStatus }) =>
      current.map((j) => (j.id === move.jobId ? { ...j, status: move.status } : j)),
  );

  // Keep the URL in step so the board can be linked to filtered (the
  // enclosure hub's "View all" does) without a server round-trip per click.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.zoneId) params.set("zone", filters.zoneId);
    if (filters.enclosureId) params.set("enclosure", filters.enclosureId);
    if (filters.allCompleted) params.set("completed", "all");
    params.set("assignee", filters.mine ? "me" : "all");
    const search = params.toString();
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, [filters]);

  const enclosuresInZone = useMemo(
    () => enclosures.filter((e) => e.zoneId === filters.zoneId),
    [enclosures, filters.zoneId],
  );

  const recentCutoff = useMemo(
    () => addDaysIso(todayIso(), -RECENT_COMPLETED_DAYS),
    [],
  );

  const visible = useMemo(
    () =>
      rows.filter((job) => {
        if (filters.mine && !job.assignees.some((a) => a.user_id === currentUserId)) return false;
        if (filters.zoneId === ELSEWHERE) {
          if (job.zone_id) return false;
        } else if (filters.zoneId && job.zone_id !== filters.zoneId) return false;
        if (filters.enclosureId && job.enclosure_id !== filters.enclosureId) return false;
        if (
          !filters.allCompleted &&
          job.status === "Completed" &&
          (job.date_completed ?? todayIso(new Date(job.updated_at))) < recentCutoff
        ) {
          return false;
        }
        return true;
      }),
    [rows, filters, recentCutoff, currentUserId],
  );

  const byStatus = useMemo(() => {
    const map = new Map<MaintenanceStatus, MaintenanceJob[]>(
      MAINTENANCE_STATUSES.map((s) => [s, []]),
    );
    for (const job of visible) map.get(job.status)?.push(job);
    // Completed reads newest first; open columns keep the due-date order.
    map.get("Completed")?.sort((a, b) =>
      (b.date_completed ?? "").localeCompare(a.date_completed ?? ""),
    );
    return map;
  }, [visible]);

  function moveJob(jobId: string, status: MaintenanceStatus) {
    const job = rows.find((j) => j.id === jobId);
    if (!job || job.status === status) return;
    setError(null);
    setDriveWarning(null);
    startTransition(async () => {
      moveOptimistically({ jobId, status });
      const result = await statusWrite((id) => setMaintenanceStatus(jobId, status, id));
      if (!result.ok) setError(result.error);
      else if (result.driveWarning) setDriveWarning(result.driveWarning);
      router.refresh();
    });
  }

  function jobTitle(job: MaintenanceJob): string {
    const translated = titles[job.id];
    return translated && translated.lang === locale ? translated.text : job.title;
  }

  /** The phone's tap: say in words what will happen, then do what the drag does. */
  async function requestMove(job: MaintenanceJob, to: MaintenanceStatus) {
    const label = maintenanceStatusLabel(t, to);
    const ok = await confirm({ destructive: false,
      body:
        to === "Completed"
          ? m.move.confirmDone(jobTitle(job))
          : m.move.confirm(jobTitle(job), maintenanceStatusLabel(t, job.status), label),
      confirmLabel: m.move.confirmLabel,
    });
    if (!ok) return;
    setMoving(null);
    moveJob(job.id, to);
  }

  const newJobHref = filters.enclosureId
    ? `/maintenance/new?enclosureId=${filters.enclosureId}`
    : filters.zoneId
      ? filters.zoneId === ELSEWHERE ? "/maintenance/new" : `/maintenance/new?zoneId=${filters.zoneId}`
      : "/maintenance/new";

  const filtered = !!filters.zoneId || !!filters.enclosureId;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3 md:flex-row md:flex-wrap md:items-end">
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-zone" className="text-xs font-medium text-muted">
            {m.filters.zone}
          </label>
          <ZoneSelectFrame colour={zones.find((z) => z.id === filters.zoneId)?.colour}>
          <select
            id="filter-zone"
            value={filters.zoneId ?? ""}
            onChange={(e) =>
              setFilters((f) => ({ ...f, zoneId: e.target.value || null, enclosureId: null }))
            }
            className={inputClass}
          >
            <option value="">{m.filters.allZones}</option>
            <option value={ELSEWHERE}>{t.maintenance.elsewhere}</option>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {placeName(locale, zone.name, labelIn(zone.labels, "name", locale))}
              </option>
            ))}
          </select>
          </ZoneSelectFrame>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filter-enclosure" className="text-xs font-medium text-muted">
            {m.filters.enclosure}
          </label>
          <select
            id="filter-enclosure"
            value={filters.enclosureId ?? ""}
            disabled={!filters.zoneId}
            onChange={(e) =>
              setFilters((f) => ({ ...f, enclosureId: e.target.value || null }))
            }
            className={inputClass}
          >
            <option value="">{m.filters.allEnclosures}</option>
            {enclosuresInZone.map((enclosure) => (
              <option key={enclosure.id} value={enclosure.id}>
                {placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale))}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-muted">{m.filters.assignee}</span>
          <div
            role="radiogroup"
            aria-label={m.filters.assignee}
            className="flex gap-1 rounded border border-border bg-background p-0.5"
          >
            {([true, false] as const).map((mine) => (
              <button
                key={String(mine)}
                type="button"
                role="radio"
                aria-checked={filters.mine === mine}
                onClick={() => setFilters((f) => ({ ...f, mine }))}
                className={`min-h-11 rounded px-3 py-1.5 text-sm font-medium transition md:min-h-0 ${
                  filters.mine === mine
                    ? "bg-primary text-primary-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {mine ? m.filters.myJobs : m.filters.everyonesJobs}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 py-2 text-sm text-foreground">
          <input
            type="checkbox"
            checked={filters.allCompleted}
            onChange={(e) => setFilters((f) => ({ ...f, allCompleted: e.target.checked }))}
          />
          {m.filters.showAllCompleted}
        </label>
        {filtered && (
          <ActionButton
            icon={ACTION_ICONS.clear}
            onClick={() =>
              setFilters((f) => ({ ...f, zoneId: null, enclosureId: null, allCompleted: false }))
            }
          >
            {m.filters.clear}
          </ActionButton>
        )}
        {canWrite && (
          <Link
            href={newJobHref}
            className="flex min-h-11 items-center justify-center gap-1 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover md:ml-auto md:min-h-9"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {m.newJob}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1">
          <span className="h-3 w-1 rounded-full bg-warning" /> {m.legend.overdue}
        </span>
        <span className="flex items-center gap-1">
          <span className="h-3 w-1 rounded-full bg-primary" /> {m.legend.dueSoon(DUE_SOON_DAYS)}
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-warning" /> {m.legend.blocked}
        </span>
        {!filters.allCompleted && <span>{m.filters.recentCompletedHint(RECENT_COMPLETED_DAYS)}</span>}
        {canMove && <span className="hidden md:inline">{m.boardHint}</span>}
      </div>

      {error && <p className="text-sm text-danger">{error}</p>}
      {driveWarning && (
        <p className="text-xs text-primary">{m.detail.driveWarning(driveWarning)}</p>
      )}

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">
          {m.empty}
        </p>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted">
          <p>{filters.mine ? m.emptyMine : m.emptyFiltered}</p>
          {filters.mine && (
            <ActionButton icon={ACTION_ICONS.clear} onClick={() => setFilters((f) => ({ ...f, mine: false }))}>
              {m.filters.everyonesJobs}
            </ActionButton>
          )}
        </div>
      ) : (
        <>
          {/* Desktop: Kanban */}
          <div className="hidden gap-4 md:grid md:grid-cols-2 lg:grid-cols-4">
            {MAINTENANCE_STATUSES.map((status) => (
              <Column
                key={status}
                status={status}
                jobs={byStatus.get(status) ?? []}
                titles={titles}
                canDrop={canMove && !isPending}
                onDrop={(jobId) => moveJob(jobId, status)}
                locale={locale}
              />
            ))}
          </div>

          {/* Phone: chips + list */}
          <div className="flex flex-col gap-3 md:hidden">
            <div className="flex gap-2 overflow-x-auto pb-1">
              <Chip active={mobileStatus === null} onClick={() => setMobileStatus(null)}>
                {m.filters.allOpen}
              </Chip>
              {MAINTENANCE_STATUSES.map((status) => (
                <Chip
                  key={status}
                  active={mobileStatus === status}
                  onClick={() => setMobileStatus(status)}
                  dot={STATUS_TONE[status].dot}
                >
                  {maintenanceStatusLabel(t, status)}{" "}
                  <span className="opacity-70">({byStatus.get(status)?.length ?? 0})</span>
                </Chip>
              ))}
            </div>
            <ul className="flex flex-col gap-2">
              {(mobileStatus
                ? (byStatus.get(mobileStatus) ?? [])
                : visible.filter((job) => job.status !== "Completed")
              ).map((job) => (
                <li key={job.id} className="flex flex-col gap-1.5">
                  <JobCard job={job} title={titles[job.id]} locale={locale} showStatus={!mobileStatus} />
                  {canMove &&
                    (moving === job.id ? (
                      <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-surface p-3">
                        <p className="text-sm font-medium text-foreground">
                          {m.move.sheetTitle(jobTitle(job))}
                        </p>
                        {MAINTENANCE_STATUSES.filter((s) => s !== job.status).map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={isPending}
                            onClick={() => void requestMove(job, s)}
                            className="flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 text-base font-medium text-foreground hover:bg-surface-hover disabled:opacity-50"
                          >
                            <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
                            <span className={`h-3 w-3 shrink-0 rounded-full ${STATUS_TONE[s].dot}`} />
                            {m.move.to(maintenanceStatusLabel(t, s))}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setMoving(null)}
                          className="rounded-lg px-4 py-3 text-base font-medium text-muted hover:text-foreground"
                        >
                          {m.move.cancel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => setMoving(job.id)}
                        className="flex items-center justify-center gap-2 rounded-lg border border-primary/40 px-4 py-3 text-base font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
                      >
                        <ArrowRight aria-hidden="true" className="h-5 w-5" />
                        {m.move.button}
                      </button>
                    ))}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/** "Ann, Bo" on a card, or "Ann +2" once a team gets long; the title has everyone. */
function teamLabel(assignees: MaintenanceJob["assignees"]): string {
  const names = assignees.map((a) => a.name);
  if (names.length <= 2) return names.join(", ");
  return `${names[0]} +${names.length - 1}`;
}

function Chip({
  active,
  onClick,
  dot,
  children,
}: {
  active: boolean;
  onClick: () => void;
  dot?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium md:min-h-0 ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-surface text-muted hover:bg-surface-hover"
      }`}
    >
      {dot && <span className={`h-2 w-2 rounded-full ${active ? "bg-primary-foreground" : dot}`} />}
      {children}
    </button>
  );
}

function Column({
  status,
  jobs,
  titles,
  canDrop,
  onDrop,
  locale,
}: {
  status: MaintenanceStatus;
  jobs: MaintenanceJob[];
  titles: Record<string, { lang: Locale; text: string }>;
  canDrop: boolean;
  onDrop: (jobId: string) => void;
  locale: Locale;
}) {
  const { t, region } = useI18n();
  const [over, setOver] = useState(false);
  const tone = STATUS_TONE[status];
  const estimated = jobs.reduce((sum, job) => sum + (job.estimated_cost ?? 0), 0);

  return (
    <section
      onDragOver={(e) => {
        if (!canDrop) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!canDrop) return;
        e.preventDefault();
        setOver(false);
        const jobId = e.dataTransfer.getData("application/x-maintenance-job");
        if (jobId) onDrop(jobId);
      }}
      className={`flex min-h-64 flex-col gap-2 rounded-lg border-t-4 bg-surface/60 p-2 transition ${tone.column} ${
        over ? "bg-primary/10 ring-2 ring-primary/40" : ""
      }`}
    >
      <header className="flex flex-col gap-0.5 px-1 pt-1">
        <h2 className={`flex items-center gap-2 text-sm font-semibold ${tone.text}`}>
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone.dot}`} />
          {maintenanceStatusLabel(t, status)}
          <span className="font-normal text-muted">({jobs.length})</span>
        </h2>
        {estimated > 0 && (
          <span className="pl-4.5 text-xs text-muted">
            {t.maintenance.estimatedTotal(formatBaht(estimated, locale, region.currencyCode))}
          </span>
        )}
      </header>
      {jobs.length === 0 ? (
        <p className="rounded border border-dashed border-border px-2 py-6 text-center text-xs text-muted">
          {t.maintenance.emptyColumn}
        </p>
      ) : (
        jobs.map((job) => (
          <JobCard key={job.id} job={job} title={titles[job.id]} locale={locale} draggable={canDrop} />
        ))
      )}
    </section>
  );
}

function JobCard({
  job,
  title,
  locale,
  draggable = false,
  showStatus = false,
}: {
  job: MaintenanceJob;
  title?: { lang: Locale; text: string };
  locale: Locale;
  draggable?: boolean;
  /** Phone list with every open status mixed: say which this one is. */
  showStatus?: boolean;
}) {
  const { t, region } = useI18n();
  const due = dueState(job.due_date, job.status);
  const photos = job.attachments.length;

  return (
    <Link
      href={`/maintenance/${job.id}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-maintenance-job", job.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`flex flex-col gap-1.5 rounded-lg border border-l-4 border-border bg-surface p-3 text-sm transition hover:bg-surface-hover ${DUE_TONE[due].card} ${
        draggable ? "cursor-grab active:cursor-grabbing" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium leading-snug text-foreground">
          {title && title.lang === locale ? title.text : job.title}
        </span>
        <span className="shrink-0 font-mono text-[10px] text-muted">{job.job_code}</span>
      </div>
      <span className="flex items-center gap-1 truncate text-xs text-muted">
        <ENCLOSURE_ICONS.zone aria-hidden="true" className="h-3 w-3 shrink-0" />
        {job.zone_id ? (
          <>
            <ZoneDot colour={job.zone_colour} className="h-2 w-2" />
            {placeName(locale, job.zone_name, labelIn(job.zone_labels, "name", locale))}
            {" › "}
            {job.enclosure_name
              ? placeName(locale, job.enclosure_name, labelIn(job.enclosure_labels, "name", locale))
              : t.maintenance.zoneWide}
          </>
        ) : (
          <>
            {t.maintenance.elsewhere}
            {job.place_text ? ` › ${job.place_text}` : ""}
          </>
        )}
      </span>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {showStatus && (
          <span className={`flex items-center gap-1 ${STATUS_TONE[job.status].text}`}>
            <span className={`h-2 w-2 rounded-full ${STATUS_TONE[job.status].dot}`} />
            {maintenanceStatusLabel(t, job.status)}
          </span>
        )}
        {job.due_date && (
          <span
            className={`flex items-center gap-1 ${
              due !== "none" ? `rounded px-1 font-medium ${DUE_TONE[due].badge}` : ""
            }`}
          >
            <CalendarClock aria-hidden="true" className="h-3 w-3" />
            {formatDate(job.due_date, locale)}
          </span>
        )}
        {job.estimated_cost != null && <span>{formatBaht(job.estimated_cost, locale, region.currencyCode)}</span>}
        {job.assignees.length > 0 && (
          <span
            className="flex items-center gap-1"
            title={job.assignees.map((a) => a.name).join(", ")}
          >
            <UserRound aria-hidden="true" className="h-3 w-3" />
            {teamLabel(job.assignees)}
          </span>
        )}
        {photos > 0 && (
          <span className="flex items-center gap-1">
            <Camera aria-hidden="true" className="h-3 w-3" />
            {photos}
          </span>
        )}
      </div>
    </Link>
  );
}
