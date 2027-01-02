import { heldPagesByBill } from "@/lib/bills/held-pages";
import { photoStorage } from "@/lib/google/photo-storage";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can } from "@/lib/permissions/can";
import { ProcedureList, type ProcedureRow } from "@/components/ProcedureList";
import { ActionLink } from "@/components/ActionLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import { noteShownFiles } from "@/lib/photos/check-once";
import type { SectionContext } from "./types";
import { dbErrorText } from "@/lib/db-error-text";

export async function renderProceduresSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, perms, t, locale, supabase, showArchived, canArchive, archivedCount, archivedToggle } = ctx;
  const { data: procedureRows, error } = await supabase
    .from("procedures")
    .select(
      "id, date, notes, procedure_types(name, labels), clinic_visits(appointment_date, reason)",
    )
    .eq("resident_id", id)
    // An archived procedure (0688, #pgfx4 t5) leaves the list the way an archived prescription does; Show archived lists it.
    .is("archived_at", null)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        date: string;
        notes: string | null;
        procedure_types: { name: string; labels: Labels } | null;
        clinic_visits: { appointment_date: string; reason: string | null } | null;
      }[]
    >();

  // X-rays and scans hang off the procedure, not the resident — same
  // second attachments query as blood tests.
  const archivedTotal = await archivedCount("procedures");
  const { data: archivedRows } = showArchived
    ? await supabase
        .from("procedures")
        .select("id, date, notes, procedure_types(name, labels), clinic_visits(appointment_date, reason)")
        .eq("resident_id", id)
        .not("archived_at", "is", null)
        .order("date", { ascending: false })
        .returns<NonNullable<typeof procedureRows>>()
    : { data: [] };
  const procedureIds = [...(procedureRows ?? []), ...(archivedRows ?? [])].map((row) => row.id);
  const { data: procedureFiles } =
    procedureIds.length > 0
      ? await supabase
          .from("attachments")
          .select("id, owner_id, drive_file_id, file_name")
          .eq("owner_type", "procedure")
          .in("owner_id", procedureIds)
          .order("uploaded_at", { ascending: true })
          .returns<
            { id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]
          >()
      : { data: [] };

  // Check once (#phstd t9): procedure pages are never public, so noting them asks nothing.
  await noteShownFiles(supabase, (procedureFiles ?? []).map((a) => a.drive_file_id), { neverPublic: true });

  // Files held while Drive is disconnected (#emhld): a count from a function that asks each record's own card, never the held rows.
  // Held files only exist while storage is not working, so nothing is asked otherwise.
  const { usable: storageOk, unknown: storageUnknown } = await photoStorage();
  const waitingCounts = await heldPagesByBill(procedureIds, storageOk && !storageUnknown, async (rid) => (await supabase.rpc("record_files_waiting", { p_owner_type: "procedure", p_owner_id: rid })).data as number | null);

  const toRow = (row: NonNullable<typeof procedureRows>[number]): ProcedureRow => ({
    id: row.id,
    date: row.date,
    notes: row.notes,
    noteTags: ctx.noteTags("procedures", "notes", row.id),
    procedure_types: row.procedure_types && { name: labelOr(row.procedure_types.labels, "name", locale, row.procedure_types.name) },
    clinic_visits: row.clinic_visits,
    filesWaiting: waitingCounts.get(row.id) ?? 0,
    attachments: (procedureFiles ?? [])
      .filter((a) => a.owner_id === row.id)
      .map((a) => ({ id: a.id, drive_file_id: a.drive_file_id, file_name: a.file_name })),
  });
  const procedures = (procedureRows ?? []).map(toRow);
  const archived = (archivedRows ?? []).map(toRow);

  return (
    <div className="flex flex-col gap-4">
      {can(perms, "medical.procedures") && (
        <div className="flex justify-end">
          <ActionLink
            href={`/procedures/new?residentId=${id}`}
            label={t.residents.sections.logProcedure}
            icon={SECTION_ICONS.procedures}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        </div>
      )}
      {error && <p className="text-sm text-danger">{await dbErrorText("residents.id.section.sections.procedures", error)}</p>}
      <ProcedureList
        residentId={id}
        procedures={procedures}
        canManage={can(perms, "medical.procedures")}
        canEdit={can(perms, "medical.procedures")}
        canArchive={canArchive("procedure")}
      />
      {archivedToggle(archivedTotal)}
      {showArchived && archived.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-muted">{t.recordArchive.archivedHeading(archived.length)}</h2>
          <ProcedureList residentId={id} procedures={archived} canArchive={canArchive("procedure")} archived />
        </section>
      )}
    </div>
  );
}
