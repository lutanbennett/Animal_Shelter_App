import Link from "@/components/Link";
import { requireRoute } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { formatDate, todayIso } from "@/lib/format";
import { can, type Permissions } from "@/lib/permissions/can";
import { mayFileBill } from "@/lib/bills/upload";
import { photoCategoriesFor } from "@/lib/google/drive-client";
import { BILL_TYPES, DOCUMENT_TYPES, isDocumentType, offeredTypes } from "@/lib/uploads/document-types";
import { WaitingUploadActions } from "./WaitingUploadActions";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  chosen_type: string;
  file_name: string;
  uploaded_at: string;
  uploaded_by: string;
  resident_id: string | null;
  residents: { name: string } | null;
};

/** The activity the table's own update policy asks per type (0551), so a button is drawn only for a login the database would let press it. */
function mayChange(perms: Permissions | null, type: string): boolean {
  switch (type) {
    case "general_bill": return can(perms, "bills.record") || can(perms, "bills.all");
    case "utility_bill":
    case "maintenance_bill": return can(perms, "bills.all");
    case "stock_receipt": return can(perms, "stock.delivery");
    case "blood_work": return can(perms, "medical.blood_tests");
    case "clinic_visit_report": return can(perms, "medical.visits", "edit");
    case "resident_photo": return can(perms, "photos.resident_add");
    case "shelter_photo": return can(perms, "photos.shelter_add");
    default: return false;
  }
}

/** What the table's read policy asks per type (0551): the same activities as mayChange, with a clinic report read at read level. */
function mayRead(perms: Permissions | null, type: string): boolean {
  return type === "clinic_visit_report" ? can(perms, "medical.visits", "read") : mayChange(perms, type);
}

/**
 * /uploads/waiting: documents uploaded and stored but not yet filed onto a record (#rvhub t3/t5). Shown to a login whose cards read any
 * type of upload (the route registry entry, which the hub's padlock reads too). document_uploads has no card of its own: its read policy asks
 * the type's own activity (0551), so a login sees only the types its cards read. The hub counts the whole shelter, so where this list shows
 * fewer, it says so, in words, and never names or shows the rest. Filing and discarding are the upload centre's own: /api/uploads/[id]/attach
 * and discardDocumentUpload.
 */
export default async function WaitingUploadsPage() {
  const { supabase, perms } = await requireRoute("/uploads/waiting");
  const { t, locale } = await getT();
  const u = t.uploadsWaiting;

  const { data, error } = await supabase
    .from("document_uploads")
    .select("id, chosen_type, file_name, uploaded_at, uploaded_by, resident_id, residents(name)")
    .is("recorded_at", null)
    .is("discarded_at", null)
    .order("uploaded_at", { ascending: true })
    .limit(200)
    .returns<Row[]>();
  const rows = data ?? [];

  // The hub counts the whole shelter and waiting_counts is called from the hub page alone, so this page cannot compare numbers. It says in words
  // when some kinds of upload are not read by this login's cards (the table's own read policy, 0551): those may be waiting for someone else.
  const othersMayWait = DOCUMENT_TYPES.some((type) => !mayRead(perms, type));

  const names = new Map<string, string>();
  const ids = [...new Set(rows.map((r) => r.uploaded_by))];
  if (ids.length) {
    // upload_uploader_names (0595) answers for any login whose cards read an upload type, names only. If it is not there yet (production gets
    // the migration first, but be safe) or returns nothing, fall back to the old read of app_users, which works for the cards that open it.
    const { data: found, error: fnError } = await supabase.rpc("upload_uploader_names", { p_ids: ids });
    for (const x of (fnError ? [] : (found as { id: string; display_name: string | null }[] | null)) ?? []) if (x.display_name) names.set(x.id, x.display_name);
    if (names.size < ids.length) {
      const { data: users } = await supabase.from("app_users").select("id, email, display_name").in("id", ids);
      for (const x of users ?? []) if (!names.has(x.id)) names.set(x.id, x.display_name || String(x.email ?? "").split("@")[0]);
    }
  }

  const offered = new Set(offeredTypes(perms, true));
  const folders = [...photoCategoriesFor(perms)];
  const today = todayIso();
  const w = u.actions;

  return (
    <main className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-4 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{u.title}</h1>
        <p className="text-sm text-muted">{u.intro}</p>
      </div>
      {error && <p className="text-sm text-danger">{u.couldNotLoad}</p>}
      {!error && othersMayWait && <p className="text-sm text-muted">{u.fewer}</p>}
      {!error && rows.length === 0 && <p className="text-sm text-muted">{othersMayWait ? u.noneHere : u.none}</p>}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const typeLabel = isDocumentType(r.chosen_type) ? t.uploadCentre.types[r.chosen_type] : r.chosen_type;
          const canFile = (BILL_TYPES as readonly string[]).includes(r.chosen_type) ? mayFileBill(perms, "bill_inbox") : offered.has(r.chosen_type as never);
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{typeLabel}</p>
                <p className="break-words text-muted" lang="und">{r.file_name}</p>
                <p className="text-muted">
                  {u.uploaded(formatDate(r.uploaded_at, locale), names.get(r.uploaded_by) ?? "—")}
                  {r.residents?.name ? <> · <Link href={`/residents/${r.resident_id}`} className="underline" lang="und">{r.residents.name}</Link></> : null}
                </p>
              </div>
              <WaitingUploadActions id={r.id} type={r.chosen_type} residentId={r.resident_id} folders={folders} today={today} canFile={canFile} canDiscard={mayChange(perms, r.chosen_type)} w={w} />
            </li>
          );
        })}
      </ul>
    </main>
  );
}
