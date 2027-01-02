import type { SupabaseClient } from "@supabase/supabase-js";
import { can, type Permissions } from "@/lib/permissions/can";
import { rows } from "@/lib/db/rows";

/**
 * The unplaced documents (#ntmch t1, 0694): each waiting document with its lines, what is known and what is missing
 * (public.unplaced_document_lines_status works "missing" out, so it cannot go stale), and the records each line could join.
 * Suggestions are read only under the target's own card, so a login is offered only what it already reads.
 */

export type Missing = "animal" | "date" | "clinic" | "amount" | "placed";
export type Target = { id: string; label: string };
export type UnplacedLine = {
  id: string;
  position: number;
  animalAsWritten: string | null;
  residentName: string | null;
  lineDate: string | null;
  description: string | null;
  amount: number | null;
  missing: Missing[];
  placedToType: "bill_line" | "clinic_visit" | null;
  placedAt: string | null;
  visits: Target[];
  billLines: Target[];
};
export type UnplacedDocument = {
  id: string;
  receivedAt: string;
  fileName: string | null;
  docType: string | null;
  documentDate: string | null;
  totalAmount: number | null;
  note: string | null;
  lines: UnplacedLine[];
};

type DocRow = { id: string; received_at: string; file_name: string | null; doc_type: string | null; document_date: string | null; total_amount: number | null; note: string | null };
type LineRow = {
  id: string; document_id: string; position: number; animal_as_written: string | null; resident_id: string | null; line_date: string | null;
  description: string | null; amount: number | null; missing: Missing[]; placed_to_type: "bill_line" | "clinic_visit" | null; placed_at: string | null;
};

const shift = (iso: string, days: number) => new Date(Date.parse(iso + "T00:00:00Z") + days * 86_400_000).toISOString().slice(0, 10);

export async function loadUnplaced(supabase: SupabaseClient, perms: Permissions): Promise<UnplacedDocument[]> {
  const docs = rows(
    await supabase
      .from("unplaced_documents")
      .select("id, received_at, file_name, doc_type, document_date, total_amount, note")
      .is("set_aside_at", null)
      .order("received_at")
      .limit(100)
      .returns<DocRow[]>(),
  );
  if (!docs.length) return [];
  const lines = rows(
    await supabase
      .from("unplaced_document_lines_status")
      .select("id, document_id, position, animal_as_written, resident_id, line_date, description, amount, missing, placed_to_type, placed_at")
      .in("document_id", docs.map((d) => d.id))
      .order("position")
      .returns<LineRow[]>(),
  );

  const residentIds = [...new Set(lines.map((l) => l.resident_id).filter((x): x is string => !!x))];
  const names = new Map<string, string>();
  if (residentIds.length && can(perms, "resident.record", "read")) {
    const r = await supabase.from("residents").select("id, name").in("id", residentIds).returns<{ id: string; name: string }[]>();
    for (const x of r.data ?? []) names.set(x.id, x.name);
  }

  const mayVisit = can(perms, "documents.unplaced", "edit") && can(perms, "medical.visits", "edit");
  const mayBill = can(perms, "documents.unplaced", "edit") && can(perms, "bills.all");
  const docById = new Map(docs.map((d) => [d.id, d]));

  const out = new Map<string, UnplacedLine[]>();
  for (const l of lines) {
    const date = l.line_date ?? docById.get(l.document_id)?.document_date ?? null;
    let visits: Target[] = [];
    let billLines: Target[] = [];
    if (!l.placed_at && mayVisit && date) {
      // A lab date may be a day after the visit, so the day before and after are offered too.
      let q = supabase.from("clinic_visits").select("id, appointment_date, residents(name)").gte("appointment_date", shift(date, -1)).lt("appointment_date", shift(date, 2)).is("archived_at", null);
      if (l.resident_id) q = q.eq("resident_id", l.resident_id);
      const v = await q.limit(20).returns<{ id: string; appointment_date: string; residents: { name: string } | null }[]>();
      visits = (v.data ?? []).map((x) => ({ id: x.id, label: `${x.appointment_date.slice(0, 10)} · ${x.residents?.name ?? ""}` }));
    }
    if (!l.placed_at && mayBill && l.amount != null) {
      const b = await supabase
        .from("bill_lines")
        .select("id, description, amount, bills!bill_lines_bill_fkey!inner(bill_date, voided_at)")
        .eq("amount", l.amount)
        .is("bills.voided_at", null)
        .limit(20)
        .returns<{ id: string; description: string | null; amount: number; bills: { bill_date: string | null } }[]>();
      billLines = (b.data ?? []).map((x) => ({ id: x.id, label: `${x.bills?.bill_date ?? ""} · ${x.description ?? ""} · ${x.amount}` }));
    }
    const line: UnplacedLine = {
      id: l.id, position: l.position, animalAsWritten: l.animal_as_written, residentName: l.resident_id ? names.get(l.resident_id) ?? null : null,
      lineDate: date, description: l.description, amount: l.amount, missing: l.missing ?? [], placedToType: l.placed_to_type, placedAt: l.placed_at,
      visits, billLines,
    };
    out.set(l.document_id, [...(out.get(l.document_id) ?? []), line]);
  }

  return docs.map((d) => ({
    id: d.id, receivedAt: d.received_at, fileName: d.file_name, docType: d.doc_type, documentDate: d.document_date,
    totalAmount: d.total_amount, note: d.note, lines: out.get(d.id) ?? [],
  }));
}
