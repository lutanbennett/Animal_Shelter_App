import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { addDaysIso, todayIso } from "@/lib/format";
import { appUserName, loadAppUsersById, type AppUser } from "@/lib/auth/app-users";
import { isTestLogin } from "@/lib/auth/test-login";
import {
  loadJobDates,
  loadOpenOccurrences,
  loadRecurringJobs,
  type OccurrenceRow,
} from "@/lib/recurring-jobs/queries";
import { canDoJob, needsForLinks } from "@/lib/recurring-jobs/eligibility";
import { withHeldRoles } from "@/lib/auth/held-roles";
import { loadEligibility } from "@/lib/recurring-jobs/eligibility-load";
import { RecurringJobsView, type JobSummary, type PersonOption, type CoveredDate, type RecordEntry } from "./RecurringJobsView";
import type { TeamMember } from "./RecurringJobForm";
import { requirePermission } from "@/lib/permissions/require";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** How far ahead the list looks for each job's next dates: far enough for a yearly job. */
const NEXT_DATES_DAYS = 400;
/** How far ahead the "handed to someone else" list reaches. */
const COVER_DAYS_AHEAD = 60;
/** How many recent outcomes the record at the bottom shows. */
const RECORD_LIMIT = 30;

/**
 * Management → Recurring jobs (0095): the rules that put a job on someone's
 * My tasks every week or month. Create, edit, pause and reassign them, with
 * a preview of the next dates while editing; hand one person's dates to
 * someone else when they are off; and see the record of what was done.
 */
export default async function RecurringJobsPage() {
  await requirePermission("recurring.manage");
  const { t } = await getT();
  const supabase = await createClient();
  const today = todayIso();
  const describe = (e: Parameters<typeof dbRefusal>[1]) => dbRefusal("recurringJobs.page", e, t).error;

  const [{ jobs, error }, peopleResult, staffingResult, recordResult] = await Promise.all([
    loadRecurringJobs(supabase),
    // The role key gates who can be given a job at all; eligibility is asked of each person's role KEY (0146).
    supabase
      .from("app_users")
      .select("id, email, display_name, archived_at, role_key")
      .is("archived_at", null)
      .returns<AppUser[]>(),
    supabase
      .from("recurring_job_staffing")
      .select("job_id, live_assignees, archived_assignees")
      .returns<{ job_id: string; live_assignees: number; archived_assignees: number }[]>(),
    supabase
      .from("recurring_job_occurrences")
      .select("job_id, occurs_on, outcome, done_by, done_at, note, reassigned_by, reassigned_at, reassign_note")
      .not("outcome", "is", null)
      .order("done_at", { ascending: false })
      .limit(RECORD_LIMIT)
      .returns<OccurrenceRow[]>(),
  ]);

  const activeIds = jobs.filter((job) => job.active).map((job) => job.id);
  const [nextResult, openResult] = await Promise.all([
    loadJobDates(supabase, describe, today, addDaysIso(today, NEXT_DATES_DAYS - 1), activeIds),
    loadOpenOccurrences(supabase, describe, jobs, new Set(activeIds), today, addDaysIso(today, COVER_DAYS_AHEAD)),
  ]);

  // Names for everyone mentioned: the usual teams (archived included, so a
  // stranded job can say who it was with), cover teams and the record.
  const users = new Map(
    (
      await withHeldRoles([
        ...(
          await loadAppUsersById(supabase, [
            ...jobs.flatMap((job) => job.assignee_ids),
            ...openResult.open.flatMap((o) => o.team),
            ...(recordResult.data ?? []).flatMap((row) => (row.done_by ? [row.done_by] : [])),
          ])
        ).values(),
      ])
    ).map((u) => [u.id, u]),
  );
  const person = (id: string) => ({
    id,
    name: appUserName(users.get(id)),
    archived: !!users.get(id)?.archived_at || !users.get(id),
    role: users.get(id)?.role_key ?? null,
    roles: users.get(id)?.role_keys ?? [],
  });
  // Only the pages jobs already link to are asked about here (the form asks for the one it is showing, via
  // eligibilityForLink): every page for every role was ~600 calls and 25 s.
  // May each role in play do the page a job links to? role_can() (0133), asked in keys because a
  // configured role's enum value is a borrowed one (0146): the people who can be picked, plus anyone
  // already on a job or its cover, so a stranded one is judged by their own role too.
  const people0 = await withHeldRoles((peopleResult.data ?? []).filter((u) => !isTestLogin(u)));
  const roleKeys = [
    ...new Set([
      ...people0.flatMap((user) => user.role_keys ?? [user.role_key]),
      ...[...users.values()].flatMap((user) => user.role_keys ?? [user.role_key]),
    ]),
  ];
  const eligibilityResult = await loadEligibility(
    supabase,
    roleKeys,
    t,
    needsForLinks(jobs.map((job) => job.link_path)),
  );
  // Someone who can still sign in but whose role cannot open the job's page:
  // given it before the picker filtered, or the link changed since. Shown as a
  // problem here rather than left to fail on their My tasks.
  const { eligibility } = eligibilityResult;
  const cannotDo = (ids: string[], linkPath: string | null) =>
    ids.filter((id) => {
      const user = users.get(id);
      return !!user && !user.archived_at && !canDoJob(user.role_keys ?? user.role_key, linkPath, eligibility);
    });

  const staffing = new Map((staffingResult.data ?? []).map((row) => [row.job_id, row]));
  const titles = new Map(jobs.map((job) => [job.id, job.title]));

  const overdue = new Map<string, number>();
  for (const o of openResult.open) {
    if (o.occurs_on < today) overdue.set(o.job.id, (overdue.get(o.job.id) ?? 0) + 1);
  }

  // "Next" leaves out dates already marked done or skipped (today's, or one
  // skipped ahead). Within the open window a date is still to do only if it
  // is open; beyond it nothing has been acted on often enough to matter.
  const openKeys = new Set(openResult.open.map((o) => `${o.job.id}:${o.occurs_on}`));
  const openUntil = addDaysIso(today, COVER_DAYS_AHEAD);

  const summaries: JobSummary[] = jobs.map((job) => ({
    job,
    team: job.assignee_ids.map(person).sort((a, b) => a.name.localeCompare(b.name)),
    liveAssignees: staffing.get(job.id)?.live_assignees ?? 0,
    cannotDo: cannotDo(job.assignee_ids, job.link_path).map((id) => person(id).name),
    nextDates: (nextResult.dates.get(job.id) ?? [])
      .filter((date) => date > openUntil || openKeys.has(`${job.id}:${date}`))
      .slice(0, 3),
    overdueCount: overdue.get(job.id) ?? 0,
    dependsOnTitle: job.depends_on_job_id ? (titles.get(job.depends_on_job_id) ?? null) : null,
  }));

  const covered: CoveredDate[] = openResult.open
    .filter((o) => o.cover)
    .map((o) => ({
      jobId: o.job.id,
      title: o.job.title,
      occursOn: o.occurs_on,
      team: o.team.map((id) => person(id).name),
      // Who the cover replaced: the usual team minus anyone still on it.
      usual: o.job.assignee_ids.filter((id) => !o.team.includes(id)).map((id) => person(id).name),
      cannotDo: cannotDo(o.team, o.job.link_path).map((id) => person(id).name),
      note: o.cover?.note ?? null,
    }));

  const record: RecordEntry[] = (recordResult.data ?? []).map((row) => ({
    key: `${row.job_id}:${row.occurs_on}`,
    title: titles.get(row.job_id) ?? "—",
    occursOn: row.occurs_on,
    outcome: row.outcome!,
    by: row.done_by ? person(row.done_by).name : "—",
    at: row.done_at!,
    note: row.note,
  }));

  const people: PersonOption[] = people0
    .map((user) => ({ id: user.id, name: appUserName(user), role: user.role_key, roles: user.role_keys ?? [user.role_key] }))
    .sort((a, b) => a.name.localeCompare(b.name));
  // Anyone on a job's usual team, archived or not, can be handed over *from*.
  const onJobs = new Map<string, TeamMember>();
  for (const job of jobs) for (const id of job.assignee_ids) onJobs.set(id, person(id));
  const handOverFrom = [...onJobs.values()].sort((a, b) => a.name.localeCompare(b.name));

  const errors = [
    error,
    eligibilityResult.error,
    await dbErrorTextOrNull("management.recurring-jobs", peopleResult.error),
    await dbErrorTextOrNull("management.recurring-jobs", staffingResult.error),
    await dbErrorTextOrNull("management.recurring-jobs", recordResult.error),
    nextResult.error,
    openResult.error,
  ].filter((message): message is string => !!message);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.management.recurringJobs.title}</h1>
        <p className="text-sm text-muted">{t.management.recurringJobs.subtitle}</p>
      </div>

      {errors.map((message) => (
        <p key={message} className="text-sm text-danger">
          {t.management.recurringJobs.couldntLoad}: {message}
        </p>
      ))}

      <RecurringJobsView
        jobs={summaries}
        people={people}
        eligibility={eligibility}
        handOverFrom={handOverFrom}
        covered={covered}
        record={record}
        today={today}
      />
    </main>
  );
}
