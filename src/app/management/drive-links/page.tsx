import Link from "@/components/Link";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatDateTime } from "@/lib/format";
import { ClearButton } from "./ClearButton";
import { ResolveButtons } from "./ResolveButtons";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

export const dynamic = "force-dynamic";

type Dead = { id: string; table_name: string; column_name: string; row_id: string | null; dead_drive_id: string; kind: "ledger" | "app_link"; answer: string };

/** /management/drive-links — the last nightly check's dead Drive ids (#dlnkc, 0555). Ledger rows are cleared; a dead link can be repointed or removed (0562). */
export default async function DriveLinksPage() {
  const { supabase, perms } = await requirePermission("files.dead_links", "read");
  const { t, locale } = await getT();
  const x = t.driveLinks;
  const canResolve = can(perms, "files.dead_links", "edit");
  const [check, dead, lastReport] = await Promise.all([
    supabase.from("drive_link_checks").select("checked_at, ids_asked, ids_unasked, changes_checked_at").maybeSingle(),
    supabase.from("drive_dead_links").select("id, table_name, column_name, row_id, dead_drive_id, kind, answer").order("table_name").returns<Dead[]>(),
    supabase.from("drive_mirror_gone").select("reported_at").order("reported_at", { ascending: false }).limit(1),
  ]);
  const error = await dbErrorTextOrNull("management.drive-links", check.error ?? dead.error);
  const all = dead.data ?? [];
  // Only the gone files a dead row names are wanted; the Pi's list is mostly replaced icons and old backups.
  const onPi = new Map<string, { path: string; gone_at: string }>();
  const deadIds = [...new Set(all.map((r) => r.dead_drive_id))];
  for (let i = 0; i < deadIds.length; i += 100) {
    const { data } = await supabase.from("drive_mirror_gone").select("gone_drive_id, path, gone_at").in("gone_drive_id", deadIds.slice(i, i + 100));
    for (const g of data ?? []) onPi.set(g.gone_drive_id as string, { path: g.path as string, gone_at: g.gone_at as string });
  }
  const reported = lastReport.data?.[0]?.reported_at as string | undefined;

  // Which resident each dead link belongs to, where it hangs off one. A row this login cannot read simply gets no link.
  const residentOf = new Map<string, string>();
  if (can(perms, "resident.record", "read")) {
    for (const r of all) if (r.table_name === "residents" && r.row_id) residentOf.set(r.id, r.row_id);
    const attached = all.filter((r) => r.table_name === "attachments" && r.row_id);
    if (attached.length) {
      const { data } = await supabase.from("attachments").select("id, owner_id").eq("owner_type", "resident").in("id", attached.slice(0, 100).map((r) => r.row_id as string));
      const owner = new Map((data ?? []).map((a) => [a.id as string, a.owner_id as string]));
      for (const r of attached) if (owner.has(r.row_id as string)) residentOf.set(r.id, owner.get(r.row_id as string)!);
    }
  }
  const what = (r: Dead) => x.what[`${r.table_name}.${r.column_name}`] ?? x.what[r.table_name] ?? x.what.other;

  const groups = [
    { kind: "app_link", heading: x.appHeading, hint: x.appHint },
    { kind: "ledger", heading: x.ledgerHeading, hint: x.ledgerHint },
  ] as const;
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{x.title}</h1>
        <p className="text-sm text-muted">{x.intro}</p>
      </div>
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : !check.data ? (
        <p className="text-sm text-muted">{x.notChecked}</p>
      ) : (
        <>
          <p className="text-sm">{x.checked(formatDateTime(check.data.checked_at, locale), check.data.ids_asked)}</p>
          {check.data.changes_checked_at && <p className="text-sm">{x.changesChecked(formatDateTime(check.data.changes_checked_at, locale))}</p>}
          {check.data.ids_unasked > 0 && <p className="text-sm text-danger">{x.unasked(check.data.ids_unasked)}</p>}
          <p className="text-sm text-muted">{x.binNote}</p>
          <p className="text-sm text-muted">{reported ? x.piReported(formatDateTime(reported, locale)) : x.piNotReported}</p>
          {groups.map((g) => {
            const rows = all.filter((r) => r.kind === g.kind);
            return (
              <section key={g.kind} className="flex min-w-0 flex-col gap-2">
                <h2 className="text-lg font-semibold text-foreground">{g.heading(rows.length)}</h2>
                <p className="text-sm text-muted">{g.hint}</p>
                {g.kind === "ledger" && rows.length > 0 && can(perms, "files.dead_links", "edit") && <ClearButton />}
                {rows.length === 0 ? (
                  <p className="text-sm text-muted">{x.none}</p>
                ) : (
                  <ul className="flex flex-col gap-2 text-sm">
                    {rows.map((r) => (
                      <li key={r.id} className="rounded border border-border bg-surface p-3 [overflow-wrap:anywhere]">
                        <p className="font-medium">{what(r)}</p>
                        <p className="text-muted">{r.answer === "trashed" ? x.inBin : x.notFound}</p>
                        {residentOf.has(r.id) && (
                          <Link href={`/residents/${residentOf.get(r.id)}`} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline md:min-h-0">
                            {x.openResident}
                          </Link>
                        )}
                        <p className="text-xs text-muted">{x.fileId(r.dead_drive_id)}</p>
                        {onPi.has(r.dead_drive_id) && <p className="mt-1">{x.onPi(onPi.get(r.dead_drive_id)!.path, formatDateTime(onPi.get(r.dead_drive_id)!.gone_at, locale))}</p>}
                        {r.kind === "app_link" && canResolve && r.table_name !== "shelters" && <ResolveButtons deadId={r.id} />}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
