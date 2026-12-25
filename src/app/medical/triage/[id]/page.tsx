import { CLINIC_COLUMNS, toClinic, type ClinicOrgRow } from "@/lib/clinics/organisations";
import { notFound } from "next/navigation";
import { rows } from "@/lib/db/rows";
import { createClient } from "@/lib/supabase/server";
import { EmailBodyText } from "@/components/EmailBodyText";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { labelOr, type Labels } from "@/lib/i18n/labels";
import { TriageForm } from "./TriageForm";

export const dynamic = "force-dynamic";

export default async function TriageItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission("medical.triage");
  const { t, locale } = await getT();
  const s = t.medicalTriage;
  // Functions cannot cross to the client: the form gets the words only.
  const words = Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "function")) as Omit<typeof s, "count" | "age" | "waiting">;
  const supabase = await createClient();
  const [item, residents, states, bloodTypes, procedureTypes, clinics] = await Promise.all([
    supabase
      .from("medical_inbox")
      .select("id, file_name, mime_type, email_from, email_subject, email_body, filed_at, set_aside_at")
      .eq("id", id)
      .returns<{ id: string; file_name: string | null; mime_type: string | null; email_from: string | null; email_subject: string | null; email_body: string | null; filed_at: string | null; set_aside_at: string | null }[]>(),
    supabase.from("residents").select("id, name, resident_code").order("name").returns<{ id: string; name: string; resident_code: string }[]>(),
    supabase.from("resident_current_state").select("resident_id").eq("is_deceased", true).returns<{ resident_id: string }[]>(),
    supabase.from("blood_test_types").select("id, name, labels").order("name").returns<{ id: string; name: string; labels: Labels }[]>(),
    supabase.from("procedure_types").select("id, name, labels").order("name").returns<{ id: string; name: string; labels: Labels }[]>(),
    supabase.from("suppliers").select(CLINIC_COLUMNS).eq("is_vet", true).is("archived_at", null).order("name").returns<ClinicOrgRow[]>(),
  ]);
  const row = rows(item)[0];
  if (!row || row.filed_at || row.set_aside_at) notFound();
  const dead = new Set(rows(states).map((r) => r.resident_id));
  const named = (rows: { id: string; name: string; labels: Labels }[] | null) => (rows ?? []).map((r) => ({ id: r.id, label: labelOr(r.labels, "name", locale, r.name) || r.name }));
  const src = `/medical/triage/${row.id}/file`;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div>
        <h1 className="break-words text-xl font-semibold text-foreground">{row.email_subject || row.file_name}</h1>
        <p className="break-words text-sm text-muted">{[row.file_name, row.email_from].filter(Boolean).join(" · ")}</p>
      </div>
      <EmailBodyText label={s.emailBody} text={row.email_body} />
      {["image/jpeg", "image/png", "image/webp"].includes(row.mime_type ?? "") && (
        <img src={src} alt={s.preview} className="max-h-96 rounded border border-border object-contain" />
      )}
      <a href={src} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:underline">{s.open}</a>
      <TriageForm
        id={row.id}
        s={words}
        residents={rows(residents).filter((r) => !dead.has(r.id)).map((r) => ({ id: r.id, label: `${r.name} (${r.resident_code})` }))}
        bloodTypes={named(rows(bloodTypes))}
        procedureTypes={named(rows(procedureTypes))}
        clinics={named(rows(clinics).map(toClinic))}
      />
    </main>
  );
}
