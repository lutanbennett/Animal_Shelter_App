import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";

type OriginRow = { id: string; name: string; date: string | null; notes: string | null };

/** Settings → Origins (0609, #ostry t2): every origin of this shelter, with how many residents came from it. */
export default async function OriginsPage() {
  await requirePermission("reference.origins", "read");
  const { t } = await getT();
  const o = t.admin.origins;

  const supabase = await createClient();
  const [originsResult, residentsResult] = await Promise.all([
    supabase.from("group_origins").select("id, name, date, notes").order("name").returns<OriginRow[]>(),
    supabase.from("residents").select("group_origin_id").not("group_origin_id", "is", null).returns<{ group_origin_id: string }[]>(),
  ]);
  const counts = new Map<string, number>();
  for (const r of residentsResult.data ?? []) counts.set(r.group_origin_id, (counts.get(r.group_origin_id) ?? 0) + 1);
  const origins = originsResult.data ?? [];

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{o.title}</h1>
        <p className="text-sm text-muted">{o.subtitle}</p>
      </div>
      {originsResult.error && <p className="text-sm text-danger">{o.couldntLoad}: {originsResult.error.message}</p>}
      {origins.length === 0 && !originsResult.error && <p className="text-sm text-muted">{o.noOrigins}</p>}
      <ul className="flex flex-col gap-2">
        {origins.map((origin) => (
          <li key={origin.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-3">
            <div className="flex flex-col">
              <span className="font-medium text-foreground">{origin.name}</span>
              <span className="text-sm text-muted">
                {[origin.date, o.residentsCount(counts.get(origin.id) ?? 0)].filter(Boolean).join(" · ")}
              </span>
            </div>
            <Link href={`/admin/origins/${origin.id}`} className="text-sm font-medium text-primary hover:underline">
              {o.open}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
