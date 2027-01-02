import { requirePermission } from "@/lib/permissions/require";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { canTagNote } from "@/lib/note-tags/can";
import { loadTagsForNote } from "@/lib/note-tags/sync";
import { ProcedureEditForm } from "./ProcedureEditForm";

/**
 * Reached from a procedure's Edit button on the resident's Procedures tab (#pgfx4 t5), the way a prescription is
 * corrected from its row. An archived procedure is not found here: restore it first.
 */
export default async function EditProcedurePage(props: PageProps<"/procedures/[id]/edit">) {
  const { perms } = await requirePermission("medical.procedures", "edit");
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("procedures")
    .select("id, resident_id, date, procedure_type_id, clinic_visit_id, notes")
    .is("archived_at", null)
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; resident_id: string; date: string; procedure_type_id: string; clinic_visit_id: string | null; notes: string | null }[]>();
  if (error) throw new Error(error.message);
  const procedure = rows?.[0];
  if (!procedure) notFound();
  const residentId = procedure.resident_id;

  const [residentResult, typesResult, visitsResult] = await Promise.all([
    supabase.from("residents").select("id, name").eq("id", residentId).limit(1)
      .returns<{ id: string; name: string }[]>(),
    supabase.from("procedure_types").select("id, name, labels").order("name", { ascending: true })
      .returns<{ id: string; name: string; labels: Labels }[]>(),
    supabase.from("clinic_visits").select("id, appointment_date, reason").is("archived_at", null)
      .eq("resident_id", residentId).order("appointment_date", { ascending: false })
      .returns<{ id: string; appointment_date: string; reason: string | null }[]>(),
  ]);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();
  // The resident by name only, as the timeline does: no second-language column (check-two-languages).
  const displayName = resident.name;
  const tabHref = `/residents/${residentId}/procedures`;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={tabHref} className="text-sm text-muted hover:text-foreground">
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.procedures.editPageTitle}</h1>
        <p className="text-sm text-muted">{t.procedures.forResident(displayName)}</p>
      </div>
      <ProcedureEditForm
        canTagNotes={canTagNote(perms, ["medical.procedures"])}
        noteTags={await loadTagsForNote(supabase, "procedures", "notes", procedure.id)}
        residentId={residentId}
        procedure={procedure}
        procedureTypes={(typesResult.data ?? []).map((type) => ({ id: type.id, name: labelOr(type.labels, "name", locale, type.name) }))}
        clinicVisits={visitsResult.data ?? []}
      />
    </main>
  );
}
