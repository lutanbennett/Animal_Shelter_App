import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import { loadAllPatients, vetFileUrl } from "@/lib/vet/across";
import VetList, { type VetListRow } from "./VetList";

/**
 * My patients (#vtmod t4, t5): every animal that has visited a clinic this login's doctor works at, from every shelter the login
 * holds the card at. Which animals is decided by vet_patients() in the database (0652), asked one shelter at a time; this page
 * draws what comes back and nothing writes.
 */
export default async function VetPage() {
  await requirePermission("vet.patients", "read");
  const { t, locale } = await getT();
  const p = t.management.visitingVet;
  const loaded = await loadAllPatients().catch(() => null);

  const rows: VetListRow[] = (loaded?.patients ?? []).map((r) => ({
    id: r.id,
    shelterId: r.shelter.id,
    shelter: r.shelter.name,
    name: localLabel(locale, r.name, r.thai_name),
    search: [r.name, r.thai_name, r.other_names, r.resident_code, r.microchip_number].filter(Boolean).join(" ").toLowerCase(),
    detail: [r.resident_code, r.species].filter(Boolean).join(" · "),
    photo: r.profile_photo_drive_file_id ? vetFileUrl(r.shelter.id, r.profile_photo_drive_file_id, "?w=160") : null,
    clinics: [...r.clinics].sort((a, b) => a.name.localeCompare(b.name)),
  }));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <header>
        <h1 className="text-2xl font-semibold">{p.title}</h1>
        <p className="text-muted-foreground text-sm">{p.subtitle}</p>
      </header>
      {!loaded ? (
        <p role="alert">{p.couldntLoad}</p>
      ) : (
        <>
          {loaded.failed.length > 0 ? <p role="alert">{p.shelterFailed(loaded.failed.join(", "))}</p> : null}
          {rows.length === 0 ? (
            <p>{p.empty}</p>
          ) : (
            <VetList
              rows={rows}
              words={{ search: p.search, shelter: p.shelter, allShelters: p.allShelters, clinic: p.clinic, allClinics: p.allClinics, noMatches: p.noMatches }}
            />
          )}
        </>
      )}
    </main>
  );
}
