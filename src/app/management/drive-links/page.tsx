import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

type Dead = { id: string; table_name: string; column_name: string; row_id: string | null; dead_drive_id: string; kind: "ledger" | "app_link"; answer: string };

/** /management/drive-links — the last nightly check's dead Drive ids (#dlnkc, 0555). Read only; #dlnkc t2 adds the job and Clear. */
export default async function DriveLinksPage() {
  const { supabase } = await requirePermission("files.dead_links", "read");
  const { t, locale } = await getT();
  const x = t.driveLinks;
  const [check, dead] = await Promise.all([
    supabase.from("drive_link_checks").select("checked_at, ids_asked, ids_unasked").maybeSingle(),
    supabase.from("drive_dead_links").select("id, table_name, column_name, row_id, dead_drive_id, kind, answer").order("table_name").returns<Dead[]>(),
  ]);
  const error = check.error?.message ?? dead.error?.message;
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
          {check.data.ids_unasked > 0 && <p className="text-sm text-danger">{x.unasked(check.data.ids_unasked)}</p>}
          {groups.map((g) => {
            const rows = (dead.data ?? []).filter((r) => r.kind === g.kind);
            return (
              <section key={g.kind} className="flex min-w-0 flex-col gap-2">
                <h2 className="text-lg font-semibold text-foreground">{g.heading(rows.length)}</h2>
                <p className="text-sm text-muted">{g.hint}</p>
                {rows.length === 0 ? (
                  <p className="text-sm text-muted">{x.none}</p>
                ) : (
                  <ul className="flex flex-col gap-2 text-sm">
                    {rows.map((r) => (
                      <li key={r.id} className="rounded border border-border bg-surface p-3 [overflow-wrap:anywhere]">
                        <p className="font-medium">
                          {r.table_name}.{r.column_name} · {r.answer}
                        </p>
                        <p className="text-muted">
                          {r.row_id ? `${r.row_id} · ` : ""}
                          {r.dead_drive_id}
                        </p>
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
