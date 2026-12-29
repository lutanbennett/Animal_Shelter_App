import Link from "@/components/Link";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";

type OriginRow = { id: string; name: string; date: string | null; notes: string | null; archived_at: string | null };

/** Settings → Origins (0609, #ostry t2): every origin of this shelter, with how many residents came from it. */
export default async function OriginsPage({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  await requirePermission("reference.origins", "read");
  const showArchived = (await searchParams).archived === "1";
  const { t } = await getT();
  const o = t.admin.origins;

  const supabase = await createClient();
  const [originsResult, residentsResult] = await Promise.all([
    supabase.from("group_origins").select("id, name, date, notes, archived_at").order("name").returns<OriginRow[]>(),
    supabase.from("residents").select("group_origin_id").not("group_origin_id", "is", null).returns<{ group_origin_id: string }[]>(),
  ]);
  const counts = new Map<string, number>();
  for (const r of residentsResult.data ?? []) counts.set(r.group_origin_id, (counts.get(r.group_origin_id) ?? 0) + 1);
  const all = originsResult.data ?? [];
  const archivedCount = all.filter((x) => x.archived_at).length;
  const origins = showArchived ? all : all.filter((x) => !x.archived_at);

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{o.title}</h1>
        <p className="text-sm text-muted">{o.subtitle}</p>
      </div>
      {(archivedCount > 0 || showArchived) && (
        <div>
          <Link href={showArchived ? "/admin/origins" : "/admin/origins?archived=1"} className="text-sm font-medium text-primary hover:underline">
            {showArchived ? o.hideArchived : o.showArchived(archivedCount)}
          </Link>
        </div>
      )}
      {originsResult.error && <p className="text-sm text-danger">{o.couldntLoad}: {originsResult.error.message}</p>}
      {origins.length === 0 && !originsResult.error && <p className="text-sm text-muted">{o.noOrigins}</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {origins.map((origin) => (
          <li key={origin.id} className="flex min-w-0">
            <Link href={`/admin/origins/${origin.id}`} className="flex w-full min-w-0 flex-col gap-1 rounded-lg border border-border bg-surface p-4 break-words hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <span className="font-semibold text-foreground">{origin.name}</span>
              <span className="text-sm text-muted">{[origin.date, o.residentsCount(counts.get(origin.id) ?? 0)].filter(Boolean).join(" · ")}</span>
              <span className="text-sm text-muted">{origin.notes?.trim() ? o.hasStory : o.noStory}</span>
              {origin.archived_at && <span className="text-sm text-muted">{o.archivedOn(origin.archived_at.slice(0, 10))}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
