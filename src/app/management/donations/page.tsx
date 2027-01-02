import { noteShownFiles } from "@/lib/photos/check-once";
import Link from "@/components/Link";
import { BackLink } from "@/components/BackLink";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { addDaysIso, formatBahtExact, formatDate, todayIso } from "@/lib/format";
import { requirePermission } from "@/lib/permissions/require";
import type { DonationMethod } from "@/lib/donations/donations";
import { DateInput } from "@/components/DateInput";
import { queueRange } from "@/lib/financial-year";
import { RetryReceiptButton } from "./RetryReceiptButton";
import { dbErrorText } from "@/lib/db-error-text";

type ListRow = {
  id: string;
  received_on: string;
  donor_name: string;
  method: DonationMethod;
  donation_lines: { amount: number | string | null }[];
  donation_receipts: { id: string; number: string; voided_at: string | null; drive_file_id: string | null; sent_at: string | null; issued_at: string }[];
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Management → Donations: the gifts received in a window, newest first, each
 * with its receipt and where that receipt stands (void, on Drive, sent), and
 * the baht total. The start of the donations ledger the Cashflow forecast has
 * no income source for. Default window: the last 90 days.
 *
 * A gift whose only receipts are void is listed but left out of the total; a
 * gift in kind has no baht figure.
 */
export default async function DonationsPage(props: PageProps<"/management/donations">) {
  await requirePermission("donation.receipt");
  const { t, locale, region } = await getT();
  const d = t.donations;
  const sp = await props.searchParams;
  const today = todayIso();
  const from = typeof sp.from === "string" && ISO.test(sp.from) ? sp.from : addDaysIso(today, -90);
  const to = typeof sp.to === "string" && ISO.test(sp.to) ? sp.to : today;

  const supabase = await createClient();
  if (sp.show === "notondrive") {
    const { data: m } = await supabase.rpc("shelter_fy_start_month");
    const range = queueRange(sp, typeof m === "number" ? m : 1);
    return NotOnDriveList({ supabase, t, locale, range });
  }
  const { data, error } = await supabase
    .from("donations")
    .select("id, received_on, donor_name, method, donation_lines(amount), donation_receipts(id, number, voided_at, drive_file_id, sent_at, issued_at)")
    .gte("received_on", from)
    .lte("received_on", to)
    .order("received_on", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<ListRow[]>();

  await noteShownFiles(supabase, (data ?? []).flatMap((r) => r.donation_receipts.map((x) => x.drive_file_id)), { neverPublic: true });
  const rows = (data ?? []).map((r) => {
    const receipts = [...r.donation_receipts].sort((a, b) => b.issued_at.localeCompare(a.issued_at));
    const live = receipts.find((x) => !x.voided_at) ?? null;
    const amounts = r.donation_lines.map((l) => (l.amount == null ? null : Number(l.amount)));
    const inKind = amounts.every((a) => a == null);
    const amount = amounts.reduce<number>((s, a) => s + Math.round((a ?? 0) * 100), 0) / 100;
    return { ...r, live, latest: receipts[0] ?? null, inKind, amount };
  });
  // Only gifts with a live receipt count: a gift whose receipts are all void is being corrected.
  const total = rows.filter((r) => r.live && !r.inKind).reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100;

  const inputClass = "rounded border border-border bg-background px-3 py-2 text-sm text-foreground";

  return (
    <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <BackLink href="/management">{t.management.landing.title}</BackLink>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-foreground">{d.title}</h1>
          <div className="flex flex-wrap gap-2">
            <Link href="/management/donations/donors" className="rounded border border-border px-4 py-2 text-sm text-foreground hover:bg-surface">
              {d.donorsLink}
            </Link>
            <Link href="/management/donations/e-donation" className="rounded border border-border px-4 py-2 text-sm text-foreground hover:bg-surface">
              {d.taxId.listLink}
            </Link>
            <Link href="/management/donations/new" className="rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover">
              {d.record}
            </Link>
          </div>
        </div>
        <p className="text-sm text-muted">{d.subtitle}</p>
      </div>

      <form className="flex flex-wrap items-end gap-3" action="/management/donations">
        <label className="flex flex-col gap-1 text-sm text-muted">
          {d.from}
          <DateInput name="from" defaultValue={from} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-muted">
          {d.to}
          <DateInput name="to" defaultValue={to} className={inputClass} />
        </label>
        <button type="submit" className="rounded border border-border px-4 py-2 text-sm text-foreground hover:bg-surface">
          {d.show}
        </button>
      </form>

      {error ? (
        <p className="text-sm text-danger">
          {d.couldntLoad}: {await dbErrorText("management.donations", error)}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{d.none}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded border border-border bg-surface px-4 py-3">
            <span className="text-sm text-muted">{d.totalFor(rows.length)}</span>
            <span className="text-lg font-semibold text-foreground">
              {d.totalBaht}: {formatBahtExact(total, locale, region.currencyCode)}
            </span>
            <span className="w-full text-xs text-muted">{d.totalNote}</span>
          </div>

          <ul className="flex flex-col divide-y divide-border rounded border border-border">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/management/donations/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-surface">
                  <span className="w-24 text-sm text-muted">{formatDate(r.received_on, locale)}</span>
                  <span className="min-w-0 flex-1 font-medium text-foreground" lang="und">
                    {r.donor_name}
                  </span>
                  <span className="text-sm text-muted">{d.methods[r.method]}</span>
                  <span className="w-28 text-right text-sm text-foreground">{r.inKind ? d.inKind : formatBahtExact(r.amount, locale, region.currencyCode)}</span>
                  <span className="flex w-full flex-wrap gap-2 text-xs sm:w-auto">
                    <span className="font-mono text-foreground">{(r.live ?? r.latest)?.number ?? d.noReceipt}</span>
                    {!r.live && r.latest && <span className="rounded bg-surface-hover px-1.5 text-muted">{d.status.void}</span>}
                    {r.live && !r.live.drive_file_id && <span className="rounded bg-warning/10 px-1.5 text-warning">{d.status.notOnDrive}</span>}
                    {r.live && (r.live.sent_at ? (
                      <span className="rounded bg-success/10 px-1.5 text-success">{d.status.sent}</span>
                    ) : (
                      <span className="rounded bg-surface px-1.5 text-muted">{d.status.notSent}</span>
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

type NotOnDriveRow = { id: string; number: string; issued_at: string; donations: { id: string; received_on: string; donor_name: string } | null };

/**
 * ?show=notondrive: every live receipt Drive has not taken yet, across all dates, which is exactly what What is waiting counts (#rvhub t3):
 * not voided and no Drive file. The page already asks donation.receipt and already shows the donor, so nothing new is shown to anyone.
 */
async function NotOnDriveList({ supabase, t, locale, range }: { range: { from: string | null; to: string | null }; supabase: Awaited<ReturnType<typeof createClient>>; t: Awaited<ReturnType<typeof getT>>["t"]; locale: Awaited<ReturnType<typeof getT>>["locale"] }) {
  const d = t.donations;
  const ranged = range.from != null || range.to != null;
  let q = supabase
    .from("donation_receipts")
    .select(ranged ? "id, number, issued_at, donations!inner(id, received_on, donor_name)" : "id, number, issued_at, donations(id, received_on, donor_name)")
    .is("voided_at", null)
    .is("drive_file_id", null);
  if (range.from) q = q.gte("donations.received_on", range.from);
  if (range.to) q = q.lte("donations.received_on", range.to);
  const { data, error } = await q.order("issued_at", { ascending: true }).limit(500).returns<NotOnDriveRow[]>();
  const rows = data ?? [];
  return (
    <main className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <BackLink href="/management/donations">{d.title}</BackLink>
        <h1 className="text-2xl font-semibold text-foreground">{d.notOnDriveList.title}</h1>
        <p className="text-sm text-muted">{d.notOnDriveList.intro}</p>
        {ranged ? <p className="text-sm text-muted">{d.notOnDriveList.range} {range.from ? formatDate(range.from, locale) : "…"} – {range.to ? formatDate(range.to, locale) : "…"}</p> : null}
        {rows.length >= 500 ? <p className="text-sm text-muted">{d.notOnDriveList.limited}</p> : null}
      </div>
      {error ? (
        <p className="text-sm text-danger">{d.couldntLoad}: {await dbErrorText("management.donations", error)}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{d.notOnDriveList.none}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded border border-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <Link href={r.donations ? `/management/donations/${r.donations.id}` : "/management/donations"} className="font-medium text-foreground underline" lang="und">
                  {r.donations?.donor_name ?? "—"}
                </Link>
                <p className="text-sm text-muted">
                  <span className="font-mono">{r.number}</span>
                  {r.donations ? ` · ${formatDate(r.donations.received_on, locale)}` : ""}
                </p>
              </div>
              <RetryReceiptButton receiptId={r.id} label={d.detail.driveRetry} failed={d.errors.driveStillDown} />
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
