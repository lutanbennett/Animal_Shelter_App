import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { refuseFor } from "@/lib/auth/require-role";
import { canOpenMedicalTimeline, loadMedicalTimeline } from "@/lib/timeline/medical";
import { Timeline } from "@/components/timeline/Timeline";
import { TimelineSwitch } from "@/components/timeline/TimelineSwitch";
import { canOpenPlacementTimeline, loadPlacementTimeline } from "@/lib/timeline/placement";
import { todayIso } from "@/lib/format";

/**
 * The Medical timeline (#rtmln t3; docs/decisions/2027-01-01-animal-timeline.md). Its own page, opened from a tile on
 * the resident hub. Each kind of point is read under the activity its own list asks (MEDICAL_KIND_READS); a login that
 * may read no medical kind is refused, as the tile is not drawn for it. Written so a second timeline (Placement, t4)
 * can sit beside it: the component and the item shape are not medical.
 */
export default async function ResidentTimelinePage(props: PageProps<"/residents/[id]/timeline">) {
  const { id } = await props.params;
  const { zoom, view: asked } = await props.searchParams;
  const { perms } = await requireFullResident();
  const canMedical = canOpenMedicalTimeline(perms);
  const canPlacement = canOpenPlacementTimeline(perms);
  if (!canMedical && !canPlacement) refuseFor(perms);
  // The timeline the address asked for, if this login may open it; otherwise the first it may.
  const view: "medical" | "placement" =
    asked === "placement" && canPlacement ? "placement" : asked === "medical" && canMedical ? "medical" : canMedical ? "medical" : "placement";
  const { t, locale } = await getT();
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("residents")
    .select("id, name")
    .eq("id", id)
    .limit(1)
    .returns<{ id: string; name: string }[]>();
  const resident = rows?.[0];
  if (!resident) notFound();
  const displayName = resident.name;

  const words = t.residents.timeline;
  const options = [
    ...(canMedical ? [{ value: "medical", label: words.title }] : []),
    ...(canPlacement ? [{ value: "placement", label: words.placementTitle }] : []),
  ];
  const zoomStart = zoom === "years" || zoom === "weeks" ? zoom : "months";
  const today = todayIso(new Date());
  const timeline =
    view === "medical" ? (
      <Timeline
        key="medical"
        items={(await loadMedicalTimeline(supabase, id, perms, locale, { unknown: "—" })).items}
        kindLabels={words.kinds}
        redKind="hospital"
        initialZoom={zoomStart}
        today={today}
      />
    ) : (
      <Timeline
        key="placement"
        items={(await loadPlacementTimeline(supabase, id, perms)).items}
        kindLabels={words.placementKinds}
        redKind="hospital"
        initialZoom={zoomStart}
        today={today}
      />
    );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <Link href={`/residents/${id}`} className="text-sm text-muted hover:text-foreground">
        {t.residents.sections.backTo(displayName)}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-foreground">{view === "medical" ? words.title : words.placementTitle}</h1>
        <TimelineSwitch value={view} options={options} label={words.show} />
      </div>
      {timeline}
    </main>
  );
}
