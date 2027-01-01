import { labelOr, type Labels } from "@/lib/i18n/labels";
import { canTagNote } from "@/lib/note-tags/can";
import { requirePermission } from "@/lib/permissions/require";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import { inShelterOrder } from "@/lib/enclosures/order";
import { notDeceasedOr } from "@/lib/residents/status";
import {
  ImmunizationForm,
  type EnclosureOption,
  type ImmunizationTypeOption,
  type ResidentOption,
  type ZoneOption,
} from "./ImmunizationForm";
import { dbErrorText } from "@/lib/db-error-text";

export default async function NewImmunizationPage(
  props: PageProps<"/immunizations/new">,
) {
  const { perms } = await requirePermission("medical.immunizations", "edit");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const preselectedIds = new Set<string>();
  const residentIdParam = searchParams.residentId;
  const residentIdsParam = searchParams.residentIds;

  if (typeof residentIdParam === "string" && residentIdParam) {
    preselectedIds.add(residentIdParam);
  }
  if (typeof residentIdsParam === "string" && residentIdsParam) {
    for (const id of residentIdsParam.split(",")) {
      if (id) preselectedIds.add(id);
    }
  }

  const supabase = await createClient();

  const [residentsResult, immunizationTypesResult, zonesResult, enclosuresResult] =
    await Promise.all([
      supabase
        .from("resident_list_view")
        .select(
          "resident_id, resident_code, name, thai_name, current_status, zone_id, enclosure_id",
        )
        .or(notDeceasedOr(preselectedIds))
        .order("name"),
      supabase
        .from("picker_immunization_types")
        .select("id, name, labels, is_mandatory, interval_months")
        .order("name"),
      supabase.from("zones").select("id, name, labels, sort_order, colour").neq("name", "Lifecycle"),
      supabase
        .from("enclosures")
        .select("id, name, labels, zone_id, sort_order, zones!inner(name)")
        .neq("zones.name", "Lifecycle"),
    ]);

  const residents: ResidentOption[] = (residentsResult.data ?? []).map(
    (r) => ({
      id: r.resident_id,
      name: r.name,
      thai_name: r.thai_name,
      current_status: r.current_status,
      zone_id: r.zone_id,
      enclosure_id: r.enclosure_id,
      code: r.resident_code,
    }),
  );

  const immunizationTypes: ImmunizationTypeOption[] = (immunizationTypesResult.data ?? []).map(
    ({ labels, ...type }) => ({ ...type, name: labelOr(labels, "name", locale, type.name) }),
  );
  // The shelter's order (Settings → Zones and Enclosures); the form filters enclosures by zone.
  const zones: ZoneOption[] = inShelterOrder(zonesResult.data ?? []);
  const enclosures: EnclosureOption[] = inShelterOrder(enclosuresResult.data ?? []);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.immunizations.pageTitle}
        </h1>
        <p className="text-sm text-muted">{t.immunizations.pageSubtitle}</p>
      </div>

      {residentsResult.error && (
        <p className="text-sm text-danger">
          {t.immunizations.couldntLoadResidents}: {await dbErrorText("immunizations.new", residentsResult.error)}
        </p>
      )}
      {immunizationTypesResult.error && (
        <p className="text-sm text-danger">
          {t.immunizations.couldntLoadTypes}:{" "}
          {await dbErrorText("immunizations.new", immunizationTypesResult.error)}
        </p>
      )}

      <ImmunizationForm
        canTagNotes={canTagNote(perms, ["medical.immunizations"])}
        residents={residents}
        immunizationTypes={immunizationTypes}
        zones={zones}
        enclosures={enclosures}
        preselectedResidentIds={[...preselectedIds]}
      />
    </main>
  );
}
