import { requireFullResident } from "@/lib/residents/who-and-where";
import { labelIn, type Labels } from "@/lib/i18n/labels";
import { canTagNote } from "@/lib/note-tags/can";
import Link from "@/components/Link";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { placeName } from "@/lib/enclosures/names";
import { PLACEMENT_ICONS } from "@/components/hub-icons";
import { RecordDeathForm } from "./RecordDeathForm";
import { todayIso } from "@/lib/format";

export default async function RecordDeathPage(
  props: PageProps<"/residents/[id]/deceased">,
) {
  await requireFullResident();
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const [residentResult, statusResult, placementResult, perms] =
    await Promise.all([
      supabase
        .from("residents")
        .select("id, name, thai_name, resident_code")
        .eq("id", id)
        .limit(1)
        .returns<
          { id: string; name: string; thai_name: string | null; resident_code: string }[]
        >(),
      supabase
        .from("resident_list_view")
        .select("current_status, enclosure_id, enclosure_name, labels, zone_name, zone_colour")
        .eq("resident_id", id)
        .limit(1)
        .returns<
          {
            current_status: string | null;
            enclosure_id: string | null;
            enclosure_name: string | null;

            labels: Labels;
            zone_name: string | null;
            zone_colour: string | null;
          }[]
        >(),
      supabase
        .from("placement_history")
        .select("start_date")
        .eq("resident_id", id)
        .is("end_date", null)
        .limit(1)
        .returns<{ start_date: string }[]>(),
      loadPermissions(),
    ]);

  // A query error (e.g. a migration not yet applied) must not look like a
  // missing resident — surface it instead of a 404.
  if (residentResult.error) throw new Error(residentResult.error.message);
  const resident = residentResult.data?.[0];
  if (!resident) notFound();

  const displayName = resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
  const status = statusResult.data?.[0];
  const canRecord = can(perms, "placement.death");
  const Icon = PLACEMENT_ICONS.deceased;

  const blocked = !canRecord
    ? t.residents.deceased.notAuthorized
    : status?.current_status === "Deceased"
      ? t.residents.deceased.errors.alreadyDeceased
      : null;

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link
        href={`/residents/${id}`}
        className="text-sm text-muted hover:text-foreground"
      >
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div>
        <h1 className="text-2xl md:flex md:items-center md:gap-3 font-semibold text-foreground">
          <Icon aria-hidden="true" className="mr-3 inline-block h-6 w-6 shrink-0 align-[-0.15em] text-muted md:mr-0 md:align-baseline" />
          {t.residents.deceased.pageTitle(displayName)}{" "}
          <span className="text-lg font-normal text-muted">
            ({resident.resident_code})
          </span>
        </h1>
        <p className="text-sm text-muted">{t.residents.deceased.pageSubtitle}</p>
      </div>

      {blocked ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          {blocked}
        </p>
      ) : (
        <RecordDeathForm
          canTagNotes={canTagNote(perms, ["placement.death"])}
          residentId={id}
          displayName={displayName}
          current={{
            enclosureId: status?.enclosure_id ?? null,
            enclosureName: placeName(locale, status?.enclosure_name, labelIn(status?.labels, "enclosure_name", "th")) || null,
            zoneName: placeName(locale, status?.zone_name, labelIn(status?.labels, "zone_name", "th")) || null,
            zoneColour: status?.zone_colour ?? null,
            since: placementResult.data?.[0]?.start_date ?? null,
          }}
          today={todayIso()}
        />
      )}
    </main>
  );
}
