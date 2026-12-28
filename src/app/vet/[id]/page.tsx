import { notFound } from "next/navigation";
import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { labelOr } from "@/lib/i18n/labels";
import { formatDate } from "@/lib/format";
import { isUuid } from "@/lib/tags/links";
import { localLabel } from "@/lib/translations/labels";
import type { VetHistory, VetPatient } from "@/lib/vet/patients";
import { myVetShelter, vetFileUrl } from "@/lib/vet/across";
import { createClient } from "@/lib/supabase/server";

/**
 * One patient, look only (#vtmod t4, t5). Everything on it comes from vet_patients() and vet_patient_history() (0652), read as
 * the animal's own shelter (`?shelter=`, one of the login's own).
 */
export default async function VetPatientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ shelter?: string }>;
}) {
  const { id } = await params;
  await requirePermission("vet.patients", "read");
  const shelter = await myVetShelter((await searchParams).shelter);
  if (!isUuid(id) || !shelter) notFound();
  const supabase = await createClient({ shelterId: shelter.id });
  const { t, locale } = await getT();
  const p = t.management.visitingVet;

  const [list, hist] = await Promise.all([
    supabase.rpc("vet_patients"),
    supabase.rpc("vet_patient_history", { p_resident: id }),
  ]);
  if (list.error || hist.error) {
    return (
      <main className="mx-auto w-full max-w-3xl p-4">
        <p role="alert">{p.couldntLoad}</p>
      </main>
    );
  }
  const animal = ((list.data ?? []) as VetPatient[]).find((r) => r.id === id);
  const history = hist.data as VetHistory | null;
  if (!animal || !history) notFound();

  const date = (d: string | null) => (d ? formatDate(d, locale) : "");
  const facts: [string, string | number | null][] = [
    [p.code, animal.resident_code],
    [p.species, animal.species],
    [p.breed, animal.breed],
    [p.sex, animal.sex],
    [p.age, animal.estimated_age_years],
    [p.size, animal.size],
    [p.colour, animal.colour],
    [p.microchip, animal.microchip_number],
    [p.desexed, animal.is_desexed === null ? null : animal.is_desexed ? p.yes : p.no],
    [p.temperament, animal.temperament_notes],
    [p.behaviour, animal.behaviour_notes],
  ];
  const line = (...parts: (string | number | null | undefined)[]) => parts.filter((x) => x !== null && x !== undefined && x !== "").join(" · ");
  const sections: [string, { id: string; text: string }[]][] = [
    [p.visits, history.visits.map((v) => ({ id: v.id, text: line(date(v.date), v.clinic, v.doctor, v.reason, v.notes) }))],
    [p.prescriptions, history.prescriptions.map((r) => ({
      id: r.id,
      text: line(labelOr(r.medication_labels, "name", locale, r.medication), r.dose, r.unit, date(r.start), date(r.end), r.notes),
    }))],
    [p.procedures, history.procedures.map((r) => ({ id: r.id, text: line(date(r.date), labelOr(r.type_labels, "name", locale, r.type), r.notes) }))],
    [p.bloodTests, history.blood_tests.map((r) => ({ id: r.id, text: line(date(r.date), labelOr(r.type_labels, "name", locale, r.type), r.results) }))],
    [p.vaccinations, history.vaccinations.map((r) => ({ id: r.id, text: line(date(r.date), labelOr(r.type_labels, "name", locale, r.type), r.notes) }))],
    [p.weights, history.weights.map((r) => ({ id: r.id, text: line(date(r.date), `${r.kg} kg`, r.notes) }))],
    [p.diets, history.diets.map((r) => ({ id: r.id, text: line(labelOr(r.diet_labels, "name", locale, r.diet), date(r.start), date(r.end), r.notes) }))],
  ];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <Link href="/vet" className="text-sm underline">{p.back}</Link>
      <h1 className="text-2xl font-semibold">{localLabel(locale, animal.name, animal.thai_name)}</h1>
      <p className="text-muted-foreground text-sm">{shelter.name}</p>
      {animal.profile_photo_drive_file_id ? (
        // eslint-disable-next-line @next/next/no-img-element -- a session-checked proxy, not a static asset
        <img src={vetFileUrl(shelter.id, animal.profile_photo_drive_file_id, "?w=800")} alt={animal.name} className="max-h-72 rounded-lg" />
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {facts.filter(([, v]) => v !== null && v !== "").map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>
      {sections.map(([title, rows]) => (
        <section key={title}>
          <h2 className="font-semibold">{title}</h2>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm">{p.none}</p>
          ) : (
            <ul className="divide-y text-sm">
              {rows.map((r) => (
                <li key={r.id} className="py-1 whitespace-pre-wrap">{r.text}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <section>
        <h2 className="font-semibold">{p.files}</h2>
        {history.files.length === 0 ? (
          <p className="text-muted-foreground text-sm">{p.none}</p>
        ) : (
          <ul className="text-sm">
            {history.files.map((f) => (
              <li key={f.id}>
                <a href={vetFileUrl(shelter.id, f.drive_file_id, f.media_kind === "video" ? "?video=1" : "")} target="_blank" rel="noreferrer" className="underline">
                  {line(f.file_name, date(f.uploaded_at))}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
