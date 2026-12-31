import { labelIn } from "@/lib/i18n/labels";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/locales";
import { placeName } from "@/lib/enclosures/names";
import { loadMaintenanceJobs } from "@/lib/maintenance/queries";
import { localizedFromRow } from "@/lib/translations/localize";
import { loadTranslations, translationKey } from "@/lib/translations/queries";
import type { MyTask, MyTaskSection } from "./types";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * Maintenance jobs the reader is on the team of (0063) that aren't
 * Completed, as `MyTask`s. Two reads rather than filtering the whole board:
 * the reader's job ids from `maintenance_assignees`, then just those jobs
 * through the board's own loader so a row here and a card there can't
 * disagree about a job.
 */
export async function loadMyMaintenanceTasks(
  supabase: SupabaseClient,
  userId: string,
  /** maintenance.jobs at Edit: whether a task offers the status control. */
  canWrite: boolean,
  t: Dictionary,
  locale: Locale,
): Promise<MyTaskSection> {
  const section: MyTaskSection = { source: "maintenance", tasks: [], error: null };

  const { data: mine, error: mineError } = await supabase
    .from("maintenance_assignees")
    .select("maintenance_id")
    .eq("user_id", userId)
    .returns<{ maintenance_id: string }[]>();
  if (mineError) return { ...section, error: await dbErrorText("my-tasks.maintenance", mineError) };
  const ids = (mine ?? []).map((row) => row.maintenance_id);
  if (ids.length === 0) return section;

  const { jobs: open, error } = await loadMaintenanceJobs(supabase, { ids }, { openOnly: true, files: false });

  // A Thai reader sees the approved Thai title, as on the board (0057).
  const translations = await loadTranslations(
    supabase,
    "maintenance",
    open.map((job) => job.id),
    locale,
  );
  const titleFor = (id: string, original: string) =>
    localizedFromRow(locale, original, translations.get(translationKey(id, "title")));


  const tasks: MyTask[] = open.map((job) => ({
    key: `maintenance:${job.id}`,
    source: "maintenance",
    title: titleFor(job.id, job.title),
    code: job.job_code,
    about: job.zone_id
      ? [
          placeName(locale, job.zone_name, labelIn(job.zone_labels, "name", locale)),
          job.enclosure_name
            ? placeName(locale, job.enclosure_name, labelIn(job.enclosure_labels, "name", locale))
            : t.maintenance.zoneWide,
        ].join(" › ")
      : [t.maintenance.elsewhere, job.place_text].filter(Boolean).join(" › "),
    due: job.due_date,
    href: `/maintenance/${job.id}`,
    others: job.assignees.filter((a) => a.user_id !== userId).map((a) => a.name),
    status: job.status,
    action: canWrite ? { kind: "maintenanceStatus", jobId: job.id, status: job.status } : null,
  }));

  return { ...section, tasks, error };
}

/**
 * For the nav badge: open jobs on the reader's team that are due today or
 * overdue. One head-only count — this runs on every page, so it doesn't
 * load the jobs themselves. Undated and later jobs aren't counted: a badge
 * that is never zero stops being read.
 */
export async function countMyUrgentMaintenance(
  supabase: SupabaseClient,
  userId: string,
  today: string,
): Promise<number> {
  const { count } = await supabase
    .from("maintenance")
    .select("id, maintenance_assignees!inner(user_id)", { count: "exact", head: true })
    .eq("maintenance_assignees.user_id", userId)
    .neq("status", "Completed")
    .lte("due_date", today);
  return count ?? 0;
}
