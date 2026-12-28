import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { localLabel } from "@/lib/translations/labels";
import type { VetPatient } from "@/lib/vet/patients";

/**
 * My patients (#vtmod t4): the animals that have visited a clinic this login's doctor works at, in the shelter being served. Which
 * animals is decided by vet_patients() in the database (0652); this page draws what it returns and nothing writes. The cross-shelter
 * list is #vtmod t5.
 */
export default async function VetPage() {
  const { supabase } = await requirePermission("vet.patients", "read");
  const { t, locale } = await getT();
  const p = t.management.visitingVet;
  const { data, error } = await supabase.rpc("vet_patients").returns<VetPatient[]>();
  const patients = [...((data as VetPatient[] | null) ?? [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <header>
        <h1 className="text-2xl font-semibold">{p.title}</h1>
        <p className="text-muted-foreground text-sm">{p.subtitle}</p>
      </header>
      {error ? (
        <p role="alert">{p.couldntLoad}</p>
      ) : patients.length === 0 ? (
        <p>{p.empty}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {patients.map((r) => (
            <li key={r.id}>
              <Link href={`/vet/${r.id}`} className="flex items-center gap-3 p-3">
                {r.profile_photo_drive_file_id ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a session-checked proxy, not a static asset
                  <img src={`/api/photos/${r.profile_photo_drive_file_id}?w=200`} alt="" className="h-12 w-12 rounded object-cover" />
                ) : (
                  <span className="bg-muted h-12 w-12 rounded" />
                )}
                <span className="min-w-0">
                  <span className="block font-medium">{localLabel(locale, r.name, r.thai_name)}</span>
                  <span className="text-muted-foreground block text-sm">
                    {[r.resident_code, r.species, ...r.clinics.map((c) => c.name)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
