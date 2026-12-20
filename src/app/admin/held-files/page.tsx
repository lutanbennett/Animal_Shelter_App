import { getT } from "@/lib/i18n/get-t";
import { formatDateTime } from "@/lib/format";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { loadHeldList } from "@/lib/holding/held-list";
import { TryAgainButton } from "./TryAgainButton";

/**
 * Settings → Files held for Google Drive (#rvhub t3, 0587 held_files_list()). Admin only, here and in the function: what is waiting, what it is for, who
 * added it, when the holding area closes and why the last try failed. To SEE and to UNSTICK: nobody files a held file, the timer does once Drive is back,
 * and "Try again now" runs that same pass. No file contents are ever shown.
 */
export default async function HeldFilesPage() {
  await requireAdminUser();
  const { t, locale } = await getT();
  const h = t.admin.heldFiles;
  const rows = await loadHeldList();
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{h.title}</h1>
          <p className="text-sm text-muted">{h.subtitle}</p>
        </div>
        <TryAgainButton />
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-border bg-surface p-4 text-muted">{h.none}</p>
      ) : (
        <ul className="flex flex-col gap-3" data-held-list>
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-4">
              <p className="break-words text-base font-semibold text-foreground">
                {h.kinds[r.kind]}
                {r.forName ? ` · ${r.forName}` : ""}
              </p>
              {r.fileName && <p className="break-all text-sm text-muted">{r.fileName}</p>}
              <p className="text-sm text-foreground">{h.addedBy(r.addedBy, formatDateTime(r.receivedAt, locale))}</p>
              <p className="text-sm text-muted">{r.closesAt ? h.closes(formatDateTime(r.closesAt, locale)) : h.notClosing}</p>
              <p className="break-words text-sm text-foreground">{r.lastError ? h.lastError(r.lastError) : h.noTryFailed}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
