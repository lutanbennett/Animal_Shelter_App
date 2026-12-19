import { notFound } from "next/navigation";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { loadMaintenanceJob } from "@/lib/maintenance/queries";
import { toPayees } from "@/lib/bills/payer";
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

  // Amounts are read for a Bills card holder (bills.all).
  const canSeeBills = can(perms, "bills.all");
  // A card is recorded by someone who may record; a Bills card holder sees every one waiting.
  const canSeeCards = can(perms, "bills.all") || can(perms, "bills.record");
  // Photos held while Drive is disconnected: the function asks the card itself and counts nothing for a login without it (#emhld t20).
  const filesWaiting = can(perms, "maintenance.photos") ? ((await supabase.rpc("record_files_waiting", { p_owner_type: "maintenance_job", p_owner_id: id })).data as number | null) ?? 0 : 0;
  const payees = canSeeBills ? toPayees((await supabase.rpc("bill_payees")).data) : [];
  const [{ bills, cost }, cards] = await Promise.all([
    canSeeBills ? loadJobBills(supabase, id) : { bills: [], cost: null },
    canSeeCards ? loadJobCards(supabase, id) : [],
  ]);

  return (
    <MaintenanceJobView
      job={job}
      canWrite={can(perms, "maintenance.jobs")}
      canPhotos={can(perms, "maintenance.photos")}
      filesWaiting={filesWaiting}
      canEnclosure={can(perms, "facility.enclosures", "read")}
      canMakeMeme={can(perms, "social.library")}
      canMove={can(perms, "maintenance.progress")}
      canDelete={can(perms, "maintenance.delete")}
      canEnterBill={can(perms, "bills.all")}
      canRecordBill={can(perms, "bills.record")}
      canCorrectBill={can(perms, "bills.correct")}
      bills={bills}
      cost={cost}
      billCards={cards}
      payees={payees}
      canManageTranslations={can(perms, "translations.manage")}
      translations={Array.from(translations.values())}
    />
  );
}
