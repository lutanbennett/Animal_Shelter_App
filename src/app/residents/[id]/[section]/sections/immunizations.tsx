import { can } from "@/lib/permissions/can";
import { labelIn, type Labels, labelOr } from "@/lib/i18n/labels";
import { formatDate, todayIso } from "@/lib/format";
import { localLabel } from "@/lib/translations/labels";
import { ArchiveRecordControl } from "@/components/ArchiveRecordControl";
import { ActionLink } from "@/components/ActionLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import type { SectionContext } from "./types";
import { Placeholder, RecordList } from "./shared";
import { NoteText } from "@/components/NoteText";
import { ClosedRecordNoteControl } from "@/components/ClosedRecordNoteControl";
import { CLOSED_NOTE_KINDS } from "@/lib/closed-record/notes";

export async function renderImmunizationsSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, isDeceased, perms, t, locale, supabase, showArchived, canArchive, archivedCount, archivedToggle, archivedList, noteTags } = ctx;
  // One round trip's wait, not five: these reads do not depend on each other (#pgfx3 t4).
  const [{ data }, immCount, { data: archivedImm }, { missing, missingLabels }, { data: nextDue }] = await Promise.all([
    supabase
      .from("immunization_records")
      .select("id, date_administered, administered_by, notes, immunization_types:picker_immunization_types(name, labels)")
      .is("archived_at", null)
      .eq("resident_id", id)
      .order("date_administered", { ascending: false })
      .returns<
        {
          id: string;
          date_administered: string;
          administered_by: string | null;
          notes: string | null;
          immunization_types: { name: string; labels: Labels } | null;
        }[]
      >(),
    archivedCount("immunization_records"),
    showArchived
      ? supabase
          .from("immunization_records")
          .select("id, date_administered, administered_by, notes, archive_reason, immunization_types:picker_immunization_types(name, labels)")
          .not("archived_at", "is", null)
          .eq("resident_id", id)
          .order("date_administered", { ascending: false })
          .returns<
            {
              id: string;
              date_administered: string;
              administered_by: string | null;
              notes: string | null;
              archive_reason: string | null;
              immunization_types: { name: string; labels: Labels } | null;
            }[]
          >()
      : { data: [] },
    (async () => {
      const { data: missing } = await supabase
        .from("immunization_compliance")
        .select("immunization_type_id, immunization_type_name")
        .eq("resident_id", id)
        .returns<{ immunization_type_id: string; immunization_type_name: string }[]>();
      // The compliance view carries no Thai (0166 kept that private view narrow); the picker view has it.
      const { data: missingLabels } =
        locale === "th" && missing && missing.length > 0
          ? await supabase
              .from("picker_immunization_types")
              .select("id, labels")
              .in("id", missing.map((m) => m.immunization_type_id))
              .returns<{ id: string; labels: Labels }[]>()
          : { data: [] as { id: string; labels: Labels }[] };
      return { missing, missingLabels };
    })(),
    supabase
      .from("immunization_next_due")
      .select("immunization_type_name, labels, next_due_date")
      .eq("resident_id", id)
      .not("next_due_date", "is", null)
      .order("next_due_date", { ascending: true })
      .returns<{ immunization_type_name: string; labels: Labels; next_due_date: string }[]>(),
  ]);
  const renderImmunization = (
    row: {
      id: string;
      date_administered: string;
      administered_by: string | null;
      notes: string | null;
      immunization_types: { name: string; labels: Labels } | null;
    },
    archived: boolean,
  ) => (
    <div className="flex flex-col gap-1">
    <div className="flex items-center justify-between gap-3">
      <span className="font-medium">
        {(row.immunization_types ? labelOr(row.immunization_types.labels, "name", locale, row.immunization_types.name) : t.residents.sections.unknownVaccine)}
      </span>
      <span className="flex flex-col items-end gap-1 text-xs text-muted">
        <span>
          {formatDate(row.date_administered, locale)}
          {row.administered_by ? ` · ${row.administered_by}` : ""}
        </span>
        {canArchive("immunization") && (
          <ArchiveRecordControl
            kind="immunization"
            residentId={id}
            id={row.id}
            archived={archived}
            subject={`${(row.immunization_types ? labelOr(row.immunization_types.labels, "name", locale, row.immunization_types.name) : t.residents.sections.unknownVaccine)} · ${formatDate(row.date_administered, locale)}`}
          />
        )}
      </span>
    </div>
    {row.notes && <span className="text-xs text-muted"><NoteText text={row.notes} tags={noteTags("immunization_records", "notes", row.id)} /></span>}
    {isDeceased && !archived && can(perms, CLOSED_NOTE_KINDS.immunization.activity) && (
      <div className="flex justify-end">
        <ClosedRecordNoteControl kind="immunization" residentId={id} id={row.id} subject={`${(row.immunization_types ? labelOr(row.immunization_types.labels, "name", locale, row.immunization_types.name) : t.residents.sections.unknownVaccine)} · ${formatDate(row.date_administered, locale)}`} />
      </div>
    )}
    </div>
  );
  const today = todayIso();
  return (
    <div className="flex flex-col gap-4">
      {!isDeceased && can(perms, "medical.immunizations") && (
        <div className="flex justify-end">
          <ActionLink
            href={`/immunizations/new?residentId=${id}`}
            label={t.residents.sections.logImmunization}
            icon={SECTION_ICONS.immunizations}
            variant="primary"
            iconOnlyOnMobile={false}
          />
        </div>
      )}
      {missing && missing.length > 0 && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm text-danger">
          {t.residents.sections.missingMandatory(
            missing
              .map((m) =>
                localLabel(locale, m.immunization_type_name, labelIn(missingLabels?.find((x) => x.id === m.immunization_type_id)?.labels, "name", locale)),
              )
              .join(", "),
          )}
        </div>
      )}
      {nextDue && nextDue.length > 0 && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <h3 className="mb-2 text-sm font-medium text-muted">
            {t.residents.sections.nextDueDates}
          </h3>
          <ul className="flex flex-col gap-1 text-sm">
            {nextDue.map((n) => (
              <li
                key={n.immunization_type_name}
                className="flex items-center justify-between"
              >
                <span className="text-foreground">
                  {localLabel(locale, n.immunization_type_name, labelIn(n.labels, "immunization_type_name", "th"))}
                </span>
                <span
                  className={
                    n.next_due_date < today
                      ? "text-danger"
                      : "text-muted"
                  }
                >
                  {formatDate(n.next_due_date, locale)}
                  {n.next_due_date < today
                    ? ` ${t.residents.sections.overdue}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data && data.length > 0 ? (
        // Closed to start at every width: what is missing and due stays on show above (#pgfx3 t1).
        <details>
          <summary className="min-h-11 cursor-pointer select-none py-3 text-sm font-medium text-foreground md:min-h-0 md:py-1 md:pointer-coarse:min-h-11 md:pointer-coarse:py-3">
            {t.residents.sections.immunizationsGiven(data.length)}
          </summary>
          <div className="pt-2">
            <RecordList
              rows={data}
              empty={t.residents.sections.empty.immunizations}
              render={(row) => renderImmunization(row, false)}
            />
          </div>
        </details>
      ) : (
        <Placeholder>{t.residents.sections.empty.immunizations}</Placeholder>
      )}
      {archivedToggle(immCount)}
      {archivedList(archivedImm ?? [], (row) => renderImmunization(row, true))}
    </div>
  );
}
