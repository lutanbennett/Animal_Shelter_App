import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { getT } from "@/lib/i18n/get-t";
import { formatBaht, formatDate } from "@/lib/format";
import { loadUnplaced } from "@/lib/unplaced/load";
import { PlaceLine, SetAside } from "./UnplacedControls";

export const dynamic = "force-dynamic";

/**
 * /review/unplaced (#ntmch t1, 0694): documents nobody could place, oldest first, each line with what is known and what is
 * missing. Opened by the Unplaced documents card (documents.unplaced). Each button is drawn only when the login's cards let its
 * own save run: placing on a visit asks medical.visits, on a bill line bills.all, setting aside documents.unplaced at edit.
 */
export default async function UnplacedDocumentsPage() {
  const { supabase, perms } = await requirePermission("documents.unplaced", "read");
  const { t, locale } = await getT();
  const s = t.unplacedDocuments;
  const docs = await loadUnplaced(supabase, perms);
  const mayEdit = can(perms, "documents.unplaced", "edit");
  const mayVisit = mayEdit && can(perms, "medical.visits", "edit");
  const mayBill = mayEdit && can(perms, "bills.all");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <div>
        <h1 className="text-xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.hint}</p>
      </div>
      {!docs.length && <p className="text-sm text-muted">{s.empty}</p>}
      {docs.map((d) => (
        <section key={d.id} className="flex flex-col gap-2 rounded-lg border border-border p-3" data-unplaced-document={d.id}>
          <div>
            <h2 className="break-words text-sm font-semibold text-foreground">{d.fileName ?? s.noName}</h2>
            <p className="text-sm text-muted">
              {[d.docType ? s.types[d.docType as keyof typeof s.types] ?? d.docType : s.typeNotSaid, d.documentDate ? formatDate(d.documentDate, locale) : null, d.totalAmount != null ? formatBaht(d.totalAmount, locale) : null, s.received(formatDate(d.receivedAt.slice(0, 10), locale))]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {d.note && <p className="text-sm text-foreground">{d.note}</p>}
          </div>
          {!d.lines.length && <p className="text-sm text-muted">{s.noLines}</p>}
          <ul className="flex flex-col gap-2">
            {d.lines.map((l) => (
              <li key={l.id} className="rounded border border-border p-2" data-unplaced-line={l.id}>
                <p className="break-words text-sm text-foreground">
                  {[l.animalAsWritten ? s.asWritten(l.animalAsWritten) : null, l.residentName, l.lineDate ? formatDate(l.lineDate, locale) : null, l.description, l.amount != null ? formatBaht(l.amount, locale) : null].filter(Boolean).join(" · ")}
                </p>
                {l.placedAt ? (
                  <p className="text-sm text-muted" data-placed>{l.placedToType === "bill_line" ? s.placedOnBill : s.placedOnVisit}</p>
                ) : (
                  <>
                    {!!l.missing.length && (
                      <p className="text-sm text-muted">
                        {s.missing}: {l.missing.filter((m) => m !== "placed").map((m) => s.missingWhat[m as Exclude<typeof m, "placed">]).join(", ") || s.onlyPlacing}
                      </p>
                    )}
                    {(mayVisit || mayBill) && <PlaceLine lineId={l.id} visits={mayVisit ? l.visits : null} billLines={mayBill ? l.billLines : null} />}
                  </>
                )}
              </li>
            ))}
          </ul>
          {mayEdit && <SetAside documentId={d.id} />}
        </section>
      ))}
    </main>
  );
}
