import { labelIn, type Labels } from "@/lib/i18n/labels";
import { formatDate } from "@/lib/format";
import { NoteText } from "@/components/NoteText";
import { placeName } from "@/lib/enclosures/names";
import { placementTypeLabel } from "@/lib/i18n/enum-labels";
import { ActionLink } from "@/components/ActionLink";
import { ArchivedBadge } from "@/components/ArchivedBadge";
import { PLACEMENT_ICONS } from "@/components/hub-icons";
import { PLACEMENT_ACTION_PATHS, placementActionsFor } from "@/lib/placements/available";
import type { SectionContext } from "./types";
import { RecordList } from "./shared";
import { ClosedRecordNoteControl } from "@/components/ClosedRecordNoteControl";
import { CLOSED_NOTE_KINDS } from "@/lib/closed-record/notes";
import { can } from "@/lib/permissions/can";
import { dbErrorText } from "@/lib/db-error-text";

export async function renderHousingSection(ctx: SectionContext): Promise<React.ReactNode> {
  const { id, residentState, isDeceased, t, locale, supabase, contactEmbed, noteTags } = ctx;
  // placement_history has two FKs to enclosures (enclosure_id and
  // previous_enclosure_id), so each embed has to name its FK or
  // PostgREST rejects the whole query as ambiguous.
  const { data, error } = await supabase
    .from("placement_history")
    .select(
      `id, placement_type, start_date, end_date, notes, cause_of_death, enclosure:enclosures!enclosure_id(name, labels), previous_enclosure:enclosures!previous_enclosure_id(name, labels), carer:${contactEmbed(true)}`,
    )
    .eq("resident_id", id)
    .order("start_date", { ascending: false })
    .returns<
      {
        id: string;
        placement_type: string;
        start_date: string;
        end_date: string | null;
        notes: string | null;
        cause_of_death: string | null;
        enclosure: { name: string; labels: Labels } | null;
        previous_enclosure: { name: string; labels: Labels } | null;
        // An archived carer is still named — this is their history —
        // with the badge, so nobody tries to place a new animal there.
        carer: {
          name: string;
          archived_at: string | null;
          archive_reason: string | null;
        } | null;
      }[]
    >();
  // Which placement actions apply depends on the lifecycle status — see
  // availablePlacementActions() for the table. The last one is primary.
  // A deceased resident has none, which is also how the read-only rule
  // shows up here.
  const actions = placementActionsFor(
    ctx.perms,
    isDeceased ? "Deceased" : residentState?.current_status,
  );
  return (
    <div className="flex flex-col gap-4">
      {actions.length > 0 && (
        <div className="flex flex-wrap justify-end gap-2">
          {actions.map((key, index) => (
            <ActionLink
              key={key}
              href={`/residents/${id}${PLACEMENT_ACTION_PATHS[key]}`}
              label={t.residents.hub.placementActions[key]}
              icon={PLACEMENT_ICONS[key]}
              variant={index === actions.length - 1 ? "primary" : "secondary"}
              iconOnlyOnMobile={false}
            />
          ))}
        </div>
      )}
      {error && (
        <p className="text-sm text-danger">{await dbErrorText("residents.id.section.sections.housing", error)}</p>
      )}
      <RecordList
        rows={data ?? []}
        empty={t.residents.sections.empty.housing}
        render={(row) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="font-medium">
                {placementTypeLabel(t, row.placement_type)}
              </span>
              <span className="text-xs text-muted">
                {formatDate(row.start_date, locale)} –{" "}
                {row.end_date
                  ? formatDate(row.end_date, locale)
                  : t.residents.sections.present}
              </span>
            </div>
            {row.enclosure?.name && (
              <span className="flex flex-wrap items-center gap-x-1 text-xs text-muted">
                {[
                  // Foster and Adopt move into a status ("Fostered"), which the row's heading already says (#pgfx3 t3).
                  row.placement_type === "Foster" || row.placement_type === "Adopt"
                    ? row.previous_enclosure?.name &&
                      t.residents.sections.movedFrom(placeName(locale, row.previous_enclosure.name, labelIn(row.previous_enclosure.labels, "name", locale)))
                    : row.previous_enclosure?.name
                    ? `${placeName(locale, row.previous_enclosure.name, labelIn(row.previous_enclosure.labels, "name", locale))} → ${placeName(locale, row.enclosure.name, labelIn(row.enclosure.labels, "name", locale))}`
                    : placeName(locale, row.enclosure.name, labelIn(row.enclosure.labels, "name", locale)),
                  row.carer?.name && (row.placement_type === "Adopt" ? t.residents.hub.adopter(row.carer.name) : t.residents.hub.carer(row.carer.name)),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {row.carer?.archived_at && (
                  <ArchivedBadge
                    label={t.contacts.archive.badge}
                    title={
                      row.carer.archive_reason
                        ? t.contacts.archive.reason(row.carer.archive_reason)
                        : undefined
                    }
                  />
                )}
              </span>
            )}
            {row.cause_of_death && (
              <span className="text-xs text-muted">
                {t.residents.deceased.banner.cause(row.cause_of_death)}
              </span>
            )}
            {row.notes && <span className="text-xs text-muted"><NoteText text={row.notes} tags={noteTags("placement_history", "notes", row.id)} /></span>}
            {isDeceased && can(ctx.perms, CLOSED_NOTE_KINDS.placement.activity) && (
              <div className="flex justify-end">
                <ClosedRecordNoteControl kind="placement" residentId={id} id={row.id} subject={`${placementTypeLabel(t, row.placement_type)} · ${formatDate(row.start_date, locale)}`} />
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}
