import { FacilitySetupLink } from "@/app/facility-setup/HubLink";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { CreateEnclosureForm } from "./CreateEnclosureForm";
import { EnclosuresTable, type EnclosureRow } from "./EnclosuresTable";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { requirePermission } from "@/lib/permissions/require";
import { inShelterOrder } from "@/lib/enclosures/order";
import { dbErrorText } from "@/lib/db-error-text";

export default async function EnclosuresPage() {
  const { perms } = await requirePermission("facility.enclosures", "edit");
  const { t } = await getT();

  const supabase = await createClient();

  const [enclosuresResult, zonesResult] = await Promise.all([
    supabase
      .from("enclosures")
      .select("id, name, description, labels, capacity, notes, zone_id, sort_order, zones(name)")
      .returns<EnclosureRow[]>(),
    supabase
      .from("zones")
      .select("id, name, sort_order")
      .returns<{ id: string; name: string; sort_order: number | null }[]>(),
  ]);

  // The shelter's order (Settings → Zones), for the groups and the zone pickers alike.
  const zones = inShelterOrder(zonesResult.data ?? []);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.enclosures.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.enclosures.subtitle}</p>
        <div className="mt-2 flex"><FacilitySetupLink perms={perms} t={t} /></div>
      </div>

      <LargerScreenNotice>
        {enclosuresResult.error && (
          <p className="text-sm text-danger">
            {t.admin.enclosures.couldntLoadEnclosures}: {await dbErrorText("admin.enclosures", enclosuresResult.error)}
          </p>
        )}
        {zonesResult.error && (
          <p className="text-sm text-danger">
            {t.admin.enclosures.couldntLoadZones}: {await dbErrorText("admin.enclosures", zonesResult.error)}
          </p>
        )}

        <CreateEnclosureForm zones={zones} />
        <EnclosuresTable enclosures={enclosuresResult.data ?? []} zones={zones} />
      </LargerScreenNotice>
    </main>
  );
}
