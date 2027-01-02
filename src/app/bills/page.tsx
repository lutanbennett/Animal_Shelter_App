import { noteShownFiles } from "@/lib/photos/check-once";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { refuseFor } from "@/lib/auth/require-role";
import { loadPermissions } from "@/lib/permissions/load";
import { can } from "@/lib/permissions/can";
import { canUseBills } from "@/lib/bills/access";
import { canOpen, routeFor } from "@/lib/permissions/routes";
import { getT } from "@/lib/i18n/get-t";
import { appUserLabel, loadAppUsersById } from "@/lib/auth/app-users";
import { formatDateTime, todayIso } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { ActionChips } from "@/components/ActionChips";
import { EmailRefusals } from "./EmailRefusals";
import { BillsInbox, type BillCard } from "./BillsInbox";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

type Row = {
  id: string;
  taken_by: string | null;
  paid_by_taker: boolean;
  source: string;
  email_from: string | null;
  email_subject: string | null;
  email_received_at: string | null;
  created_at: string;
  bill_date: string | null;
  amount: number | string | null;
  note: string | null;
  supplier_id: string | null;
  email_sender_check: string | null;
  rejected_at: string | null;
  reject_reason: string | null;
  delivery_id: string | null;
  maintenance_id: string | null;
  is_slip: boolean;
  slip_payee: string | null;
};

/** How many rejected cards are listed, newest first. All of them are kept. */
const REJECTED_SHOWN = 30;

/**
 * /bills — receipts waiting for review (#bdsln step 3). A login with the record card photographs one and types the amount and
 * a short note; a Bills card holder finalises it into a bill or rejects it. Opens for either (canUseBills); the database
 * shows a recorder only their own cards. "Bills" on screen, never "receipts" for the shelter's own donation receipts (0168).
 */
export default async function BillsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const perms = await loadPermissions();
  if (!canUseBills(perms)) refuseFor(perms);

  const { t, locale } = await getT();
  const b = t.bills.page;
  // One chip per page that hangs off this one, each drawn only when the destination itself would open (same registry entry).
  const chips = ["/bills/new", "/bills/list", "/bills/utilities", "/bills/vet-costs", "/bills/import", "/bills/settings"].flatMap((href) => {
    const route = routeFor(href);
    return route && canOpen(perms, route) ? [{ href, label: route.label(t) }] : [];
  });
  const reviews = can(perms, "bills.all");

  const columns = "id, taken_by, paid_by_taker, source, email_from, email_subject, email_received_at, created_at, bill_date, amount, note, supplier_id, rejected_at, reject_reason, delivery_id, maintenance_id, email_sender_check, is_slip, slip_payee";
  const [waitingResult, rejectedResult, refusalsResult] = await Promise.all([
    supabase.from("bills_inbox").select(columns).is("bill_id", null).is("rejected_at", null).order("created_at", { ascending: true }).returns<Row[]>(),
    supabase.from("bills_inbox").select(columns).not("rejected_at", "is", null).order("rejected_at", { ascending: false }).limit(REJECTED_SHOWN).returns<Row[]>(),
    // Mail to this shelter's bills address that could not be filed. The database shows it to bills.all holders only.
    reviews
      ? supabase.from("bills_email_refusals").select("id, received_at, email_from, reason, email_body").is("dismissed_at", null).order("received_at", { ascending: false }).limit(20).returns<{ id: string; received_at: string; email_from: string | null; reason: string; email_body: string | null }[]>()
      : Promise.resolve({ data: [] as { id: string; received_at: string; email_from: string | null; reason: string; email_body: string | null }[] }),
  ]);
  const waiting = waitingResult.data ?? [];
  const rejected = rejectedResult.data ?? [];
  const all = [...waiting, ...rejected];

  const [photosResult, takers] = await Promise.all([
    all.length
      ? supabase
          .from("attachments")
          .select("id, owner_id, drive_file_id, file_name")
          .eq("owner_type", "bill_inbox")
          .in("owner_id", all.map((c) => c.id))
          .order("uploaded_at", { ascending: true })
          .returns<{ id: string; owner_id: string; drive_file_id: string; file_name: string | null }[]>()
      : Promise.resolve({ data: [], error: null }),
    loadAppUsersById(supabase, all.flatMap((c) => (c.taken_by ? [c.taken_by] : []))),
  ]);

  await noteShownFiles(supabase, (photosResult.data ?? []).map((p) => p.drive_file_id), { neverPublic: true });
  const photosByCard = new Map<string, BillCard["photos"]>();
  for (const p of photosResult.data ?? []) {
    const list = photosByCard.get(p.owner_id) ?? [];
    list.push({ id: p.id, url: driveImageUrl(p.drive_file_id), name: p.file_name ?? "", isPdf: /\.pdf$/i.test(p.file_name ?? "") });
    photosByCard.set(p.owner_id, list);
  }

  // Photos kept while Drive is disconnected, for the waiting cards only: the folded rejected list does not draw them (record_files_waiting asks the card's own read check; 0586).
  const heldByCard = new Map<string, number>();
  await Promise.all(waiting.map(async (c) => {
    const { data: n } = await supabase.rpc("record_files_waiting", { p_owner_type: "bill_inbox", p_owner_id: c.id });
    if (typeof n === "number" && n > 0) heldByCard.set(c.id, n);
  }));

  const toCard = (c: Row): BillCard => {
    const taker = c.taken_by ? takers.get(c.taken_by) : undefined;
    return {
      id: c.id,
      addedBy:
        c.source === "email"
          ? b.addedByEmail(c.email_from ?? "—", c.email_subject ?? "", formatDateTime(c.email_received_at ?? c.created_at, locale))
          : b.addedBy(taker ? appUserLabel(taker) : "—", formatDateTime(c.created_at, locale)),
      amount: c.amount == null ? "" : String(c.amount),
      date: c.bill_date ?? todayIso(new Date(c.created_at).getTime()),
      note: c.note ?? "",
      supplierId: c.supplier_id ?? "",
      sender: c.email_sender_check,
      rejectReason: c.reject_reason ?? "",
      fromDelivery: c.delivery_id != null,
      maintenanceId: c.maintenance_id ?? "",
      isSlip: c.is_slip,
      slipPayee: c.slip_payee ?? "",
      photos: photosByCard.get(c.id) ?? [],
      heldPhotos: heldByCard.get(c.id) ?? 0,
      paidBy: c.paid_by_taker && c.taken_by ? `user:${c.taken_by}` : "",
    };
  };

  const loadError = await dbErrorTextOrNull("bills", waitingResult.error ?? rejectedResult.error ?? photosResult.error);

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.bills.title}</h1>
        <p className="text-sm text-muted">{reviews ? b.subtitleReview : b.subtitleRecord}</p>
      </div>
      {loadError && <p className="text-sm text-danger">{loadError}</p>}
      <ActionChips chips={chips} />
      {reviews && (refusalsResult.data ?? []).length > 0 && (
        <EmailRefusals
          title={b.emailRefusalsTitle}
          hint={b.emailRefusalsHint}
          dismissLabel={b.dismiss}
          items={(refusalsResult.data ?? []).map((r) => ({ id: r.id, text: b.emailRefusalLine(r.email_from ?? "", formatDateTime(r.received_at, locale), r.reason), body: r.email_body }))}
          bodyLabel={b.emailBody}
        />
      )}
      <BillsInbox cards={waiting.map(toCard)} rejected={rejected.map(toCard)} reviews={reviews} />
    </main>
  );
}
