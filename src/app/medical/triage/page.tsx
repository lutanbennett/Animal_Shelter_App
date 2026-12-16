import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatDate } from "@/lib/format";
import { RefusalList } from "./RefusalList";

export const dynamic = "force-dynamic";

/** The medical@ queue, oldest first (#mdocs). Read and written under medical.triage; the policies ask the same. */
export default async function MedicalTriagePage() {
  const perms = await loadPermissions();
  if (!can(perms, "medical.triage")) redirect("/");
  const { t, locale } = await getT();
  const s = t.medicalTriage;
  const supabase = await createClient();
  const [{ data: rows }, { data: refusals }] = await Promise.all([
    supabase
      .from("medical_inbox")
      .select("id, received_at, file_name, email_from, email_subject")
      .is("filed_at", null)
      .is("set_aside_at", null)
      .order("received_at")
      .limit(200)
      .returns<{ id: string; received_at: string; file_name: string | null; email_from: string | null; email_subject: string | null }[]>(),
    supabase
      .from("medical_email_refusals")
      .select("id, received_at, email_from, email_subject, reason")
      .is("dismissed_at", null)
      .order("received_at", { ascending: false })
      .limit(50)
      .returns<{ id: string; received_at: string; email_from: string | null; email_subject: string | null; reason: string }[]>(),
  ]);
  const waiting = rows ?? [];
  // eslint-disable-next-line react-hooks/purity -- a server component renders once per request
  const now = Date.now();
  const days = (iso: string) => Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.hint}</p>
      </div>
      <p className="text-sm font-medium text-foreground">{waiting.length ? s.count(waiting.length, days(waiting[0].received_at)) : s.empty}</p>
      <ul className="flex flex-col gap-2">
        {waiting.map((r) => (
          <li key={r.id}>
            <Link href={`/medical/triage/${r.id}`} className="block rounded-lg border border-border p-3 hover:bg-surface-hover">
              <span className="block break-words text-sm font-medium text-foreground">{r.email_subject || r.file_name}</span>
              <span className="block break-words text-sm text-muted">
                {[r.file_name, r.email_from, formatDate(r.received_at.slice(0, 10), locale), s.age(days(r.received_at))].filter(Boolean).join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!!refusals?.length && (
        <RefusalList
          title={s.refusalsTitle}
          hint={s.refusalsHint}
          dismissLabel={s.dismiss}
          items={refusals.map((r) => ({ id: r.id, text: [formatDate(r.received_at.slice(0, 10), locale), r.email_from, r.email_subject, r.reason].filter(Boolean).join(" · ") }))}
        />
      )}
    </main>
  );
}
