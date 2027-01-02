import { CreditCard, MapPin, Plus, QrCode } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import Link from "@/components/Link";
import { inShelterOrder } from "@/lib/enclosures/order";
import { parseShape } from "@/lib/facility-map/geometry";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { can } from "@/lib/permissions/can";
import { requireRoute } from "@/lib/permissions/require";
import { loadOccupants } from "@/lib/residents/who-and-where";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** The Lifecycle pseudo-zone holds status buckets, not places (the same rule as /enclosures). */
const SYSTEM_ZONE = "Lifecycle";

type ZoneRow = { id: string; name: string; labels: Labels; internal: boolean; sort_order: number | null };
type EnclosureRow = { id: string; name: string; labels: Labels; capacity: number | null; zone_id: string; sort_order: number | null; map_shape: unknown };

/**
 * Facility set-up (#mrhub t3, docs/decisions/2026-12-30-mrhub-shape.md): what needs attention, four figures, what is
 * printed and put up, then each zone with its enclosures. Every part asks what the page it replaces asks; the resident
 * counts come from the same read as /enclosures, so the two cannot disagree. The forms stay on their own pages.
 */
export default async function FacilitySetupPage() {
  const { supabase, perms } = await requireRoute("/facility-setup");
  const { t, locale } = await getT();
  const f = t.facilitySetup;

  const read = can(perms, "facility.enclosures", "read");
  const edit = can(perms, "facility.enclosures", "edit");
  const cards = can(perms, "facility.signage_print", "read");

  const [zonesResult, enclosuresResult, occupants] = read
    ? await Promise.all([
        supabase.from("zones").select("id, name, labels, internal, sort_order").neq("name", SYSTEM_ZONE).returns<ZoneRow[]>(),
        supabase.from("enclosures").select("id, name, labels, capacity, zone_id, sort_order, map_shape").returns<EnclosureRow[]>(),
        loadOccupants(supabase),
      ])
    : [null, null, null];

  const counts = new Map<string, number>();
  for (const row of occupants?.data ?? []) counts.set(row.enclosure_id, (counts.get(row.enclosure_id) ?? 0) + 1);

  const zones = inShelterOrder(zonesResult?.data ?? []).map((zone) => {
    const enclosures = inShelterOrder((enclosuresResult?.data ?? []).filter((e) => e.zone_id === zone.id)).map((e) => ({
      id: e.id,
      name: labelOr(e.labels, "name", locale, e.name),
      capacity: e.capacity,
      residents: counts.get(e.id) ?? 0,
      // Off-site zones are never drawn on the map (the editor lists on-site places only).
      mapped: zone.internal ? parseShape(e.map_shape) != null : null,
    }));
    return {
      id: zone.id,
      name: labelOr(zone.labels, "name", locale, zone.name),
      enclosures,
      free: enclosures.reduce((n, e) => n + (e.capacity == null ? 0 : Math.max(0, e.capacity - e.residents)), 0),
    };
  });

  const all = zones.flatMap((z) => z.enclosures);
  const over = all.filter((e) => e.capacity != null && e.residents > e.capacity);
  const mappable = all.filter((e) => e.mapped != null);
  const unmapped = mappable.filter((e) => !e.mapped);
  const errors = [await dbErrorTextOrNull("facility-setup", zonesResult?.error), await dbErrorTextOrNull("facility-setup", enclosuresResult?.error), await dbErrorTextOrNull("facility-setup", occupants?.error)].filter(Boolean);

  const attention = [
    over.length ? f.overCapacity(over.map((e) => e.name).join(", ")) : "",
    edit && unmapped.length ? f.notMapped(unmapped.length) : "",
  ].filter(Boolean);

  const figures = [
    { label: f.zones, value: String(zones.length) },
    { label: f.enclosures, value: String(all.length) },
    { label: f.spacesFree, value: String(zones.reduce((n, z) => n + z.free, 0)) },
    ...(edit ? [{ label: f.onMap, value: f.onMapValue(mappable.length - unmapped.length, mappable.length) }] : []),
  ];

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{f.title}</h1>
        <p className="text-sm text-muted">{f.subtitle}</p>
      </div>

      {errors.length > 0 && <p className="text-sm text-danger">{f.couldntLoad(errors.join("; "))}</p>}

      {read && errors.length === 0 && (
        <>
          <p className="rounded border border-border bg-surface p-3 text-sm font-medium text-foreground">
            {attention.length ? attention.join(" ") : f.nothingNeeds}
          </p>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {figures.map((x) => (
              <div key={x.label} className="rounded border border-border bg-surface p-3">
                <dt className="text-xs font-medium text-muted">{x.label}</dt>
                <dd className="text-2xl font-semibold text-foreground">{x.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {(read || cards) && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{f.print}</h2>
          <div className="flex flex-wrap gap-2">
            {read && <ActionLink href="/enclosures/tags" label={t.enclosures.tagsTitle} icon={QrCode} iconOnlyOnMobile={false} />}
            {cards && <ActionLink href="/enclosures/playing-cards" label={t.playingCards.title} icon={CreditCard} iconOnlyOnMobile={false} />}
          </div>
        </section>
      )}

      {read && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">{f.places}</h2>
          {edit && (
            <div className="flex flex-wrap gap-2">
              <ActionLink href="/admin/zones" label={f.editZones} icon={Plus} iconOnlyOnMobile={false} />
              <ActionLink href="/admin/enclosures" label={f.editEnclosures} icon={Plus} iconOnlyOnMobile={false} />
              <ActionLink href="/admin/facility-map" label={f.editMap} icon={MapPin} iconOnlyOnMobile={false} />
            </div>
          )}
          {zones.length === 0 && errors.length === 0 && <p className="text-sm text-muted">{f.noZones}</p>}
          {zones.map((zone) => (
            <div key={zone.id} className="rounded border border-border bg-surface">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border p-3">
                <h3 className="font-semibold text-foreground">{zone.name}</h3>
                <p className="text-sm text-muted">{f.free(zone.free)}</p>
              </div>
              {zone.enclosures.length === 0 ? (
                <p className="p-3 text-sm text-muted">{f.noEnclosures}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {zone.enclosures.map((e) => (
                    <li key={e.id}>
                      <Link href={`/enclosures/${e.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-surface-hover">
                        <span className="font-medium text-foreground">{e.name}</span>
                        <span className="flex flex-wrap items-center gap-3 text-muted">
                          <span className={e.capacity != null && e.residents > e.capacity ? "font-medium text-warning" : undefined}>
                            {e.capacity == null ? t.enclosures.residentsCount(e.residents) : t.enclosures.occupancy(e.residents, e.capacity)}
                          </span>
                          {edit && e.mapped != null && <span>{e.mapped ? f.mapped : f.unmapped}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
