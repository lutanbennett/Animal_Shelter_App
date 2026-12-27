import { ActionLink } from "@/components/ActionLink";
import { ACTION_ICONS } from "@/components/hub-icons";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { loadEnclosureOptions } from "@/lib/enclosures/options";
import { loadAssignableUsers } from "@/lib/auth/app-users";
import { loadMaintenanceJob } from "@/lib/maintenance/queries";
import { MaintenanceForm } from "../../MaintenanceForm";

export default async function EditMaintenancePage(
  props: PageProps<"/maintenance/[id]/edit">,
) {
  const { id } = await props.params;
  const { t } = await getT();
  const { supabase, perms } = await requirePermission("maintenance.jobs", "read");

  const [job, options, assignees] = await Promise.all([
    loadMaintenanceJob(supabase, id),
    loadEnclosureOptions(supabase),
    loadAssignableUsers(supabase),
  ]);
  if (!job) notFound();

  if (!can(perms, "maintenance.jobs")) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{t.maintenance.editJob}</h1>
        <p className="text-sm text-muted">{t.maintenance.detail.readOnly}</p>
        <div>
          <ActionLink href={`/maintenance/${job.id}`} label={t.maintenance.backToJob} icon={ACTION_ICONS.back} iconOnlyOnMobile={false} />
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={`/maintenance/${job.id}`} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
        {t.maintenance.backToJob}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {job.job_code} · {t.maintenance.editJob}
        </h1>
        <p className="text-sm text-muted">{t.maintenance.editJobSubtitle}</p>
      </div>

      {options.error && (
        <p className="text-sm text-danger">
          {t.enclosures.couldntLoadEnclosures}: {options.error}
        </p>
      )}

      <MaintenanceForm
        mode="edit"
        zones={options.zones}
        enclosures={options.enclosures}
        initial={job}
        cancelHref={`/maintenance/${job.id}`}
        assignees={assignees.users}
      />
    </main>
  );
}
