import { FacilitySetupLink } from "@/app/facility-setup/HubLink";
import Link from "@/components/Link";
import { getT } from "@/lib/i18n/get-t";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getTagOrigin } from "@/lib/tags/origin";
import { TagPress } from "./TagPress";
import { dbErrorText } from "@/lib/db-error-text";

/** The Lifecycle pseudo-zone holds status buckets, not kennels, so it gets no tags. */
const SYSTEM_ZONE = "Lifecycle";

/**
 * Kennel tag artwork for the reader's own shelter (#qr3dp, #noscr). Reading the enclosures is the whole permission:
 * the same tag links are already copyable from /enclosures. The shelter comes from the per-shelter policies.
 */
export default async function KennelTagsPage({ searchParams }: { searchParams: Promise<{ zone?: string }> }) {
  const { zone } = await searchParams;
  const { supabase, perms } = await requirePermission("facility.enclosures", "read");
  const { t } = await getT();
  const [{ data, error }, tagOrigin] = await Promise.all([
    supabase
      .from("enclosures")
      .select("name, short_code, zones(name)")
      .returns<{ name: string; short_code: string; zones: { name: string } | null }[]>(),
    getTagOrigin(),
  ]);
  const physical = (data ?? []).filter((e) => e.zones?.name !== SYSTEM_ZONE);
  const zoneNames = [...new Set(physical.map((e) => e.zones?.name).filter((n): n is string => !!n))].sort();
  // One download is one zone, so a whole run of frames is one colour (#encsn t5). An unknown ?zone= reads as all zones.
  const chosen = zone && zoneNames.includes(zone) ? zone : null;
  const enclosures = physical.filter((e) => !chosen || e.zones?.name === chosen).map(({ name, short_code }) => ({ name, short_code }));

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <Link href="/enclosures" className="text-sm text-muted">
        ← {t.enclosures.pageTitle}
      </Link>
      <div className="flex"><FacilitySetupLink perms={perms} t={t} /></div>
      <h1 className="text-2xl font-semibold text-foreground">{t.enclosures.tagsTitle}</h1>
      <p className="max-w-prose text-sm text-muted">{t.enclosures.tagsIntro}</p>
      <p className="max-w-prose text-sm text-muted">{t.enclosures.tagsVisitor}</p>
      {can(perms, "facility.signage_print", "read") && (
        <Link href="/enclosures/playing-cards" className="inline-flex min-h-11 w-fit items-center text-sm font-medium underline">
          {t.playingCards.title}
        </Link>
      )}
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          {t.enclosures.tagsZone}
          <select name="zone" defaultValue={chosen ?? ""} className="min-h-11 rounded border border-border bg-background px-2 text-sm">
            <option value="">{t.enclosures.tagsAllZones}</option>
            {zoneNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-11 rounded border border-border px-4 py-2 text-sm font-medium">
          {t.enclosures.tagsShowZone}
        </button>
      </form>
      {error ? (
        <p className="text-sm text-danger">
          {t.enclosures.couldntLoadEnclosures}: {await dbErrorText("enclosures.tags", error)}
        </p>
      ) : enclosures.length === 0 ? (
        <p className="text-sm">{t.enclosures.tagsNone}</p>
      ) : (
        <>
          <p className="text-sm">
            {t.enclosures.tagsCount} {enclosures.length}
          </p>
          <TagPress enclosures={enclosures} tagOrigin={tagOrigin} zoneName={chosen} />
        </>
      )}
    </main>
  );
}
