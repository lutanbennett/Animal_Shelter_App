import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { BackLink } from "@/components/BackLink";
import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadDietOptions } from "@/lib/diets/recipes";
import { DietForm } from "../DietForm";
import { canTagNote } from "@/lib/note-tags/can";
import { loadDietResident } from "../resident";
import { dbErrorText } from "@/lib/db-error-text";

/** Reached from the resident's Diet tab or the hub's Diet card. */
export default async function NewDietPage(props: PageProps<"/diets/new">) {
  const { perms } = await requirePermission("medical.diet", "edit");
  const searchParams = await props.searchParams;
  const { t, locale } = await getT();

  const residentId = searchParams.residentId;
  if (typeof residentId !== "string" || !residentId) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.pageTitle}</h1>
        <p className="text-sm text-muted">{t.diets.noResidentSelected}</p>
        {can(perms, "resident.record", "read") && (
          <BackLink href="/residents">
          {t.residents.hub.backToResidents}
        </BackLink>
        )}
      </main>
    );
  }

  const supabase = await createClient();
  const [resident, dietTypes] = await Promise.all([
    loadDietResident(supabase, residentId),
    loadDietOptions(supabase, locale),
  ]);

  if (!resident) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.pageTitle}</h1>
        <p className="text-sm text-danger">{t.diets.residentNotFound}</p>
      </main>
    );
  }

  const tabHref = `/residents/${residentId}/diet`;

  // The database would reject the insert anyway (0026 lock); say so up
  // front rather than after the form is filled in.
  if (resident.isDeceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.pageTitle}</h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <BackLink href={`/residents/${residentId}`}>
          {t.residents.sections.backTo(resident.displayName)}
        </BackLink>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={tabHref} className="text-sm text-muted hover:text-foreground">
        {t.residents.sections.backTo(resident.displayName)}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.pageTitle}</h1>
        <p className="text-sm text-muted">{t.diets.pageSubtitle}</p>
      </div>

      {dietTypes.error && (
        <p className="text-sm text-danger">
          {t.diets.couldntLoadDietTypes}: {await dbErrorText("diets.new", dietTypes.error)}
        </p>
      )}

      <DietForm
        canTagNotes={canTagNote(perms, ["medical.diet"])}
        residentId={residentId}
        residentDisplayName={resident.displayName}
        residentSize={resident.size}
        diets={dietTypes.data ?? []}
        cancelHref={tabHref}
      />
    </main>
  );
}
