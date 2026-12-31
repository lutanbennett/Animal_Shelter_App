import { FacilitySetupLink } from "@/app/facility-setup/HubLink";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { CreateZoneForm } from "./CreateZoneForm";
import { ZonesTable, type ZoneRow } from "./ZonesTable";
import { LargerScreenNotice } from "@/components/LargerScreenNotice";
import { requirePermission } from "@/lib/permissions/require";
import { dbErrorText } from "@/lib/db-error-text";

export default async function ZonesPage() {
  const { perms } = await requirePermission("facility.enclosures", "edit");
  const { t } = await getT();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("zones")
    .select("id, name, labels, internal, sort_order, colour")
    .returns<ZoneRow[]>();

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.zones.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.zones.subtitle}</p>
        <div className="mt-2 flex"><FacilitySetupLink perms={perms} t={t} /></div>
      </div>

      <LargerScreenNotice>
        {error && (
          <p className="text-sm text-danger">
            {t.admin.zones.couldntLoad}: {await dbErrorText("admin.zones", error)}
          </p>
        )}

        <CreateZoneForm />
        <ZonesTable zones={data ?? []} />
      </LargerScreenNotice>
    </main>
  );
}
