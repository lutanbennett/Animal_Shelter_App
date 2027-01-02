import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { addDaysIso } from "@/lib/format";
import { appUserLabel, loadAppUsersById } from "@/lib/auth/app-users";
import {
  MAX_SPAN_DAYS,
  loadOpenOccurrences,
  loadRecurringJobs,
  type DescribeDbError,
  type OpenOccurrence,
} from "@/lib/recurring-jobs/queries";
import { timeOfDayRank } from "@/lib/recurring-jobs/rule";
import { canDoJob, needsForLinks } from "@/lib/recurring-jobs/eligibility";
import { dbRefusal } from "@/lib/db-refusal";
import { loadEligibility } from "@/lib/recurring-jobs/eligibility-load";
import type { MyTask, MyTaskSection } from "./types";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * How far ahead /my looks for recurring jobs: the coming week, so Monday's
 * stocktake is visible on Friday. Only today and overdue count towards the
 * nav badge.
 */
export const RECURRING_DAYS_AHEAD = 6;

/**
 * The reader's open occurrences from the overdue look-back to `to`: dates
 * whose effective team (0095 — the cover team if the date has one, else the
 * usual team) includes them. A date handed to someone else drops off the
 * usual person's list; a date handed to the reader appears on theirs even
 * when the job isn't usually theirs.
 */
async function loadMine(
  supabase: SupabaseClient,
  describe: DescribeDbError,
  userId: string,
  today: string,
  to: string,
): Promise<{ open: OpenOccurrence[]; error: string | null }> {
  const [{ jobs, error }, covered] = await Promise.all([
    loadRecurringJobs(supabase),
    supabase
      .from("recurring_job_occurrence_assignees")
      .select("job_id")
      .eq("user_id", userId)
      .gte("occurs_on", addDaysIso(to, -(MAX_SPAN_DAYS - 1)))
      .lte("occurs_on", to)
      .returns<{ job_id: string }[]>(),
  ]);
  if (error) return { open: [], error };
  if (covered.error) return { open: [], error: await dbErrorText("my-tasks.recurring", covered.error) };

  const ids = new Set([
    ...jobs.filter((job) => job.assignee_ids.includes(userId)).map((job) => job.id),
    ...(covered.data ?? []).map((row) => row.job_id),
  ]);
  const result = await loadOpenOccurrences(supabase, describe, jobs, ids, today, to);
  return { ...result, open: result.open.filter((o) => o.team.includes(userId)) };
}

export async function loadMyRecurringTasks(
  supabase: SupabaseClient,
  userId: string,
  /** Every role the reader holds today (Permissions.roles): a covering Head of Medical may do the maintenance jobs. */
  role: string | readonly string[] | null,
  t: Dictionary,
  today: string,
): Promise<MyTaskSection> {
  const section: MyTaskSection = { source: "recurring", tasks: [], error: null };
  const { open, error } = await loadMine(
    supabase,
    (e) => dbRefusal("recurringJobs.loadMine", e, t).error,
    userId,
    today,
    addDaysIso(today, RECURRING_DAYS_AHEAD),
  );
  if (error) return { ...section, error };
  if (open.length === 0) return section;

  const users = await loadAppUsersById(
    supabase,
    open.flatMap((o) => o.team),
  );
  const r = t.my.recurring;

  // Only the reader's own role is asked about: role_can() answers anyone about
  // their own role and refuses them about any other (0133), and only about the pages
  // their own jobs link to, not the whole registry.
  const { eligibility, error: eligibilityError } = await loadEligibility(
    supabase,
    Array.isArray(role) ? role : [role],
    t,
    needsForLinks(open.map((o) => o.job.link_path)),
  );
  if (eligibilityError) return { ...section, error: eligibilityError };

  // A job the reader's role isn't given (a doctor on any recurring job, or a
  // job on a page their role can't open — assigned before the picker
  // filtered by role, or the link changed since) keeps its place on the list,
  // since it is still theirs to skip or pass back, but loses its link and
  // says to ask management to reassign it.
  // Done early is offered on a job's next date only, so a whole week of a daily job cannot be ticked off at once.
  const nextAhead = new Set<string>();
  const tasks: MyTask[] = open
    .sort(
      (a, b) =>
        a.occurs_on.localeCompare(b.occurs_on) ||
        timeOfDayRank(a.job.time_of_day) - timeOfDayRank(b.job.time_of_day) ||
        a.job.title.localeCompare(b.job.title),
    )
    .map((o) => {
      const early = o.occurs_on > today;
      const canMarkDone = !early || !nextAhead.has(o.job.id);
      if (early) nextAhead.add(o.job.id);
      return {
      key: `recurring:${o.job.id}:${o.occurs_on}`,
      source: "recurring",
      title: o.job.title,
      about: [
        t.management.recurringJobs.timesOfDay[o.job.time_of_day],
        o.cover ? (o.cover.note ? r.handedToYouBecause(o.cover.note) : r.handedToYou) : null,
        canDoJob(role, o.job.link_path, eligibility) ? null : r.cannotDo,
      ]
        .filter(Boolean)
        .join(" · "),
      due: o.occurs_on,
      href: canDoJob(role, o.job.link_path, eligibility) ? o.job.link_path : null,
      others: o.team
        .filter((id) => id !== userId)
        .map((id) => appUserLabel(users.get(id)))
        .sort((a, b) => a.localeCompare(b)),
      status: null,
      waitingFor: o.waitingFor?.title ?? null,
      description: o.job.description,
      action: {
        kind: "recurringOutcome",
        jobId: o.job.id,
        occursOn: o.occurs_on,
        canMarkDone,
        early,
      },
    };
    });

  return { ...section, tasks };
}

/**
 * For the nav badge: the reader's recurring jobs due today or overdue. Counted in the database
 * (my_urgent_recurring_count, 0692) with the rules openOccurrences() applies, so the two-year date list and the
 * outcome history are not read into the app on every page with the menu. The reader is auth.uid(), so userId only
 * has to be the signed-in login, which every caller passes.
 */
export async function countMyUrgentRecurring(
  supabase: SupabaseClient,
  userId: string,
  today: string,
): Promise<number> {
  const { data, error } = await supabase.rpc("my_urgent_recurring_count", { p_today: today });
  // A refused read showed 0 before too (the old count discarded its error).
  if (error) return 0;
  return typeof data === "number" ? data : 0;
}
