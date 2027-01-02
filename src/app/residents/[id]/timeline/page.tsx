import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { refuseFor } from "@/lib/auth/require-role";
import { canOpenMedicalTimeline, loadMedicalTimeline } from "@/lib/timeline/medical";
import { Timeline } from "@/components/timeline/Timeline";

/**
 * The Medical timeline (#rtmln t3; docs/decisions/2027-01-01-animal-timeline.md). Its own page, opened from a tile on
 * the resident hub. Each kind of point is read under the activity its own list asks (MEDICAL_KIND_READS); a login that
 * may read no medical kind is refused, as the tile is not drawn for it. Written so a second timeline (Placement, t4)
 * can sit beside it: the component and the item shape are not medical.
 */
export default async function ResidentTimelinePage(props: PageProps<"/residents/[id]/timeline">) {
  const { id } = await props.params;
  const { perms } = await requireFullResident();
  if (!canOpenMedicalTimeline(perms)) refuseFor(perms);
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("residents")
    .select("id, name, thai_name")
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; name: string; thai_name: string | null }[]>();
  const resident = rows?.[0];
  if (!resident) notFound();
  const displayName = resident.thai_name ? `${resident.name} (${resident.thai_name})` : resident.name;

  const words = t.residents.timeline;
  const { items } = await loadMedicalTimeline(supabase, id, perms, locale, { unknown: "—" });

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={`/residents/${id}`} className="text-sm text-muted hover:text-foreground">
        {t.residents.sections.backTo(displayName)}
      </Link>
      <h1 className="text-2xl font-semibold text-foreground">{words.title}</h1>
      <Timeline
        items={items}
        kindLabels={words.kinds}
        redKind="hospital"
        locale={locale}
        words={{
          zoom: words.zoom,
          years: words.years,
          months: words.months,
          weeks: words.weeks,
          empty: words.empty,
          open: words.open,
          close: words.close,
          things: words.things,
          stillOpen: words.stillOpen,
          from: words.from,
        }}
      />
    </main>
  );
}
