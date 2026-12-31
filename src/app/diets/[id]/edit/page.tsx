import { requirePermission } from "@/lib/permissions/require";
import { BackLink } from "@/components/BackLink";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { loadDietOptions } from "@/lib/diets/recipes";
import { DietForm, type DietInitial } from "../../DietForm";
import { canTagNote } from "@/lib/note-tags/can";
import { loadTagsForNote } from "@/lib/note-tags/sync";
import { loadDietResident } from "../../resident";
import { dbErrorText } from "@/lib/db-error-text";

/** Reached from a row's Edit link on the resident's Diet tab. */
export default async function EditDietPage(props: PageProps<"/diets/[id]/edit">) {
  const { perms } = await requirePermission("medical.diet", "edit");
  const { id } = await props.params;
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows, error } = await supabase
    .from("resident_diets")
    .select("id, resident_id, diet_id, start_date, end_date, meals_per_day, portion_factor, notes")
    .eq("id", id)
    .limit(1)
    .returns<(DietInitial & { resident_id: string })[]>();
  if (error) throw new Error(error.message);
  const diet = rows?.[0];
  if (!diet) notFound();

  const [resident, dietTypes] = await Promise.all([
    loadDietResident(supabase, diet.resident_id),
    loadDietOptions(supabase, locale),
  ]);
  if (!resident) notFound();

  const tabHref = `/residents/${diet.resident_id}/diet`;

  if (resident.isDeceased) {
    return (
      <main className="flex flex-1 flex-col gap-4 p-6">
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.editPageTitle}</h1>
        <p className="text-sm text-muted">{t.residents.deceased.recordClosed}</p>
        <BackLink href={tabHref}>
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
        <h1 className="text-2xl font-semibold text-foreground">{t.diets.editPageTitle}</h1>
        <p className="text-sm text-muted">{t.diets.editPageSubtitle}</p>
      </div>

      {dietTypes.error && (
        <p className="text-sm text-danger">
          {t.diets.couldntLoadDietTypes}: {await dbErrorText("diets.id.edit", dietTypes.error)}
        </p>
      )}

      <DietForm
        mode="edit"
        canTagNotes={canTagNote(perms, ["medical.diet"])}
        noteTags={await loadTagsForNote(supabase, "resident_diets", "notes", diet.id)}
        residentId={diet.resident_id}
        residentDisplayName={resident.displayName}
        residentSize={resident.size}
        diets={dietTypes.data ?? []}
        initial={diet}
        cancelHref={tabHref}
      />
    </main>
  );
}
