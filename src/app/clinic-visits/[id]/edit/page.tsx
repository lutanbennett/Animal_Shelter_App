import { CLINIC_COLUMNS, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { canTagNote } from "@/lib/note-tags/can";
import { loadTagsForNote } from "@/lib/note-tags/sync";
import { requirePermission } from "@/lib/permissions/require";
import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr } from "@/lib/i18n/labels";
import { loadDoctorNamesByClinic } from "@/lib/clinics/doctors";
import type { ClinicOption } from "@/app/clinic-visits/new/ClinicVisitForm";
import { MicrochipLine } from "@/components/MicrochipForm";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { BillPhotosSection } from "@/components/BillPhotosSection";
import { loadBillPhotos, loadVisitBillPhotos } from "@/lib/bills/photos";
import { ClinicVisitEditForm, type ClinicVisitInitial } from "./ClinicVisitEditForm";
import { dbErrorText } from "@/lib/db-error-text";

/** Reached from a row's Edit link on the resident's clinic visits tab. */
export default async function EditClinicVisitPage(props: PageProps<"/clinic-visits/[id]/edit">) {
  await requirePermission("medical.visits", "edit");
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("clinic_visits")
    .select("id, resident_id, clinic_id, on_site, appointment_date, status, reason, doctor_name, notes")
    .eq("id", id)
    .limit(1)
    .returns<ClinicVisitInitial[]>();
  if (error) throw new Error(error.message);
  const visit = rows?.[0];
  if (!visit) notFound();

  // An archived organisation is off every picker, except as the clinic this visit already has.
  const clinicsQuery = supabase
    .from("suppliers")
    .select(CLINIC_COLUMNS)
    .eq("is_vet", true)
    .or(visit.clinic_id ? `archived_at.is.null,id.eq.${visit.clinic_id}` : "archived_at.is.null")
    .order("name");

  const [residentResult, stateResult, clinicsResult, doctorNamesByClinic, perms] = await Promise.all([
    supabase
      .from("residents")
      .select("id, name, thai_name, microchip_number, microchip_implanted_on")
      .eq("id", visit.resident_id)
      .limit(1)
      .returns<
        {
          id: string;
          name: string;
          thai_name: string | null;
          microchip_number: string | null;
          microchip_implanted_on: string | null;
        }[]
      >(),
    supabase
      .from("resident_current_state")
      .select("is_deceased")
      .eq("resident_id", visit.resident_id)
      .limit(1)
      .returns<{ is_deceased: boolean }[]>(),
    clinicsQuery.returns<ClinicOrgRow[]>(),
    loadDoctorNamesByClinic(supabase),
    loadPermissions(),
  ]);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();
  const clinics: ClinicOption[] = (clinicsResult.data ?? []).map(toClinic).map(({ id, name, labels }) => ({
    id,
    name: labelOr(labels, "name", locale, name),
  }));

  // Old invoices filed on the visit stay viewable; a new one goes on a bill, entered under bills.all (#bphfl t2).
  // The bill owns its receipt (0545): the pages of the bills naming this visit first, then any copy still filed on the visit itself.
  const ownPhotos = (await loadBillPhotos(supabase, "clinic_visit", [visit.id])).get(visit.id) ?? [];
  const billPhotos = [...ownPhotos, ...(await loadVisitBillPhotos(supabase, visit.id)).filter((p) => !ownPhotos.some((o) => o.url === p.url))];
  const canBill = can(perms, "bills.all") && visit.status !== "cancelled";

  const displayName = resident.thai_name ? `${resident.name} (${resident.thai_name})` : resident.name;
  const tabHref = `/residents/${visit.resident_id}/clinic-visits`;

  // 0310 opens a dead resident's visit to its notes only (its cost is bill lines), so the form is drawn with just that.
  const deceased = stateResult.data?.[0]?.is_deceased === true;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={tabHref} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.vetVisits.editPageTitle}</h1>
        <p className="text-sm text-muted">{deceased ? t.vetVisits.record.deceasedNote : t.vetVisits.editPageSubtitle}</p>
      </div>

      {/* The chip beside the visit it was checked or implanted at; recording one is on the resident's Edit page (#pgfx2). */}
      {!deceased && resident.microchip_number && (
        <MicrochipLine
          residentId={visit.resident_id}
          number={resident.microchip_number}
          implantedOn={resident.microchip_implanted_on}
          canEdit={false}
        />
      )}

      {clinicsResult.error && (
        <p className="text-sm text-danger">
          {t.vetVisits.couldntLoadVets}: {await dbErrorText("clinic-visits.id.edit", clinicsResult.error)}
        </p>
      )}

      <ClinicVisitEditForm
        canTagNotes={canTagNote(perms, ["medical.visits"])}
        noteTags={await loadTagsForNote(supabase, "clinic_visits", "notes", visit.id)}
        visit={visit}
        clinics={clinics}
        doctorNamesByClinic={doctorNamesByClinic}
        canAddDoctor={can(perms, "clinics.doctors")}
        residentDisplayName={displayName}
        cancelHref={tabHref}
        costNotesOnly={deceased}
      />

      {(billPhotos.length > 0 || canBill) && (
        <section className="flex max-w-2xl flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{t.bills.photo.title}</h2>
          <BillPhotosSection kind="clinic_visit" ownerId={visit.id} photos={billPhotos} canAdd={false} />
          {canBill && (
            <div>
              <ActionLink href={`/bills/new?visit=${visit.id}`} label={t.bills.entry.addForVisit} icon={ACTION_ICONS.add} iconOnlyOnMobile={false} />
            </div>
          )}
        </section>
      )}
    </main>
  );
}
