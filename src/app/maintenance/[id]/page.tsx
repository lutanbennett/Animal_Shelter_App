import { notFound } from "next/navigation";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { loadMaintenanceJob } from "@/lib/maintenance/queries";
import { loadJobBills, loadJobCards } from "@/lib/maintenance/bills";
import { loadTranslations } from "@/lib/translations/queries";
import { MaintenanceJobView } from "./MaintenanceJobView";

/**
 * /maintenance/[id] — one job: status control, details, and the before /
 * after photo sections with their uploaders. This is the page a phone
 * lands on from the mobile list, so everything a person on site needs
 * (move it along, photograph the finished work) is here rather than on
 * the board.
 */
export default async function MaintenanceJobPage(props: PageProps<"/maintenance/[id]">) {
  const { id } = await props.params;
  const { supabase, perms } = await requirePermission("maintenance.jobs", "read");

  const [job, translations] = await Promise.all([
    loadMaintenanceJob(supabase, id),
    // The job's title and description in the other language (0057).
    loadTranslations(supabase, "maintenance", [id], /* #intpl: the editor panel shows Thai until it can choose a language */ "th"),
  ]);
  if (!job) notFound();

  // Amounts are read for a Bills card holder (bills.all) or maintenance.bills, the old job bills' activity.
  const canEnter = can(perms, "bills.all");
  const canDeleteOld = can(perms, "maintenance.bills");
  const canSee = canEnter || canDeleteOld;
  // Recording for review is for someone who may record but not enter.
  const canRecord = !canEnter && can(perms, "bills.record");
  const [{ bills, cost }, cards] = await Promise.all([
    canSee ? loadJobBills(supabase, id) : { bills: [], cost: null },
    canEnter || canRecord ? loadJobCards(supabase, id) : [],
  ]);

  return (
    <MaintenanceJobView
      job={job}
      canWrite={can(perms, "maintenance.jobs")}
      canPhotos={can(perms, "maintenance.photos")}
      canEnclosure={can(perms, "facility.enclosures", "read")}
      canMakeMeme={can(perms, "social.library")}
      canMove={can(perms, "maintenance.progress")}
      canDelete={can(perms, "maintenance.delete")}
      billAccess={{ see: canSee, enter: canEnter, record: canRecord, deleteOld: canDeleteOld, correct: canEnter && can(perms, "bills.correct") }}
      bills={bills}
      cost={cost}
      billCards={cards}
      canManageTranslations={can(perms, "translations.manage")}
      translations={Array.from(translations.values())}
    />
  );
}
