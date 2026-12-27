import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { formatBaht, formatDate } from "@/lib/format";
import { driveImageUrl } from "@/lib/google/drive-client";
import { requirePermission } from "@/lib/permissions/require";
import { loadTaxPack, type TaxLine, type TaxPack } from "@/lib/bills/tax-pack";
import { taxPeriod } from "@/lib/bills/tax-period";
import Link from "@/components/Link";
import { ChevronDown } from "lucide-react";

/**
 * Management → Tax pack (#00e3u): for an outside accountant. A period's expenses by type with every receipt linked, the
 * donation receipts issued in it, and how many bills are still waiting to be filed. It READS ONLY: the only controls are
 * the period and the two downloads, which ask reports.finance like the page. Dated on the bill's invoice date; fixed
 * outgoings are a forecast and are not read.
 */
export default async function TaxPackPage(props: PageProps<"/management/tax-pack">) {
  await requirePermission("reports.finance", "read");
  const { t, locale, region } = await getT();
  const c = t.management.taxPack;
  const e = t.management.expenses;
  const searchParams = await props.searchParams;
  const period = taxPeriod(searchParams.from, searchParams.to);
  const openType = typeof searchParams.open === "string" ? searchParams.open : null;
  const showAll = searchParams.all === "1";
  const supabase = await createClient();

  let pack: TaxPack | null = null;
  let failure = "";
  try {
    pack = await loadTaxPack(supabase, period);
  } catch (error) {
    failure = (error as Error).message;
  }

  // Lines that add up, by type. A bill dated only to a year or unreadable is in no total, and is said so below.
  const types = new Map<string, TaxLine[]>();
  const counted = (pack?.lines ?? []).filter((l) => l.amount !== null);
  const outside = (pack?.lines ?? []).filter((l) => l.amount === null);
  for (const l of counted) {
    const label = [l.parentType, l.type].filter(Boolean).join(" › ");
    types.set(label, [...(types.get(label) ?? []), l]);
  }
  const sum = (lines: TaxLine[]) => lines.reduce((n, l) => n + Math.round((l.amount ?? 0) * 100), 0) / 100;
  const given = (pack?.receipts ?? []).filter((r) => !r.voided).reduce((n, r) => n + Math.round(r.total * 100), 0) / 100;
  const exportHref = (what: "expenses" | "donations") => `/management/tax-pack/export?from=${period.fromMonth}&to=${period.toMonth}&what=${what}`;
  // Detail lines are drawn only for the type asked for (or all of them, for printing): a year of lines is over a megabyte of page.
  const packHref = (extra: string) => `/management/tax-pack?from=${period.fromMonth}&to=${period.toMonth}${extra}`;
  const button = "inline-flex min-h-11 items-center self-start rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover";
  const notice = "rounded border border-border bg-surface px-4 py-3 text-sm text-foreground";

  const receipts = (l: TaxLine) =>
    l.receiptFileIds.length > 0 ? (
      <span className="flex flex-wrap gap-2">
        {l.receiptFileIds.map((id, i) => (
          <a key={id} href={driveImageUrl(id)} target="_blank" rel="noreferrer" className="text-primary underline">
            {l.receiptFileIds.length > 1 ? `${e.receipt} ${i + 1}` : e.receipt}
          </a>
        ))}
      </span>
    ) : (
      <span className="text-muted">{e.noReceipt}</span>
    );

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{c.title}</h1>
        <p className="text-sm text-muted">{c.subtitle}</p>
      </div>

      {/* A plain GET form, so the period is in the address and the downloads use the same one. */}
      <form className="flex flex-wrap items-end gap-3 text-sm" action="/management/tax-pack">
        <label className="flex flex-col gap-1">
          {c.from}
          <input type="month" name="from" defaultValue={period.fromMonth} required className="min-h-11 rounded border border-border bg-surface px-3" />
        </label>
        <label className="flex flex-col gap-1">
          {c.to}
          <input type="month" name="to" defaultValue={period.toMonth} required className="min-h-11 rounded border border-border bg-surface px-3" />
        </label>
        <button type="submit" className={button}>
          {c.show}
        </button>
      </form>

      {!pack ? (
        <p className="text-sm text-danger">
          {e.couldntLoad}: {failure}
        </p>
      ) : (
        <>
          <p className={notice} role="status">
            <span className="font-medium">{e.waitingLead}</span> {pack.waiting > 0 ? e.waiting(pack.waiting) : e.allFiled}
          </p>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              {c.expenses}: {formatBaht(sum(counted), locale, region.currencyCode)}
            </h2>
            <a href={exportHref("expenses")} className={button}>
              {c.downloadExpenses}
            </a>
            {outside.map((l, i) => (
              <p key={i} className={notice} role="status">
                <span className="font-medium">{e.lessPreciseLead}</span> {e.lessPrecise(l.bills, formatBaht(l.notInTotal ?? 0, locale, region.currencyCode), l.datePrecision === "year" ? e.howYear : e.howNone)}
              </p>
            ))}
            {counted.length === 0 ? (
              <p className="text-sm text-muted">{c.noExpenses}</p>
            ) : (
              <div className="flex flex-col border-t border-border">
                <div className="flex flex-wrap gap-3 py-2 text-sm">
                  <Link href={packHref(showAll ? "" : "&all=1")} className="text-primary underline">
                    {showAll ? c.collapseAll : c.showEveryLine}
                  </Link>
                </div>
                {[...types].sort(([a], [b]) => a.localeCompare(b)).map(([label, lines]) => !(showAll || label === openType) ? (
                  <Link key={label} href={`${packHref(`&open=${encodeURIComponent(label)}`)}#type-${encodeURIComponent(label)}`} scroll={false} className="flex min-h-11 items-center gap-2 border-b border-border py-2 text-sm font-medium text-foreground hover:bg-surface-hover">
                    <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 -rotate-90 text-muted" />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
                    <span className="shrink-0 tabular-nums">{formatBaht(sum(lines), locale, region.currencyCode)}</span>
                  </Link>
                ) : (
                  <details key={label} id={`type-${encodeURIComponent(label)}`} open className="border-b border-border">
                    <summary className="flex min-h-11 cursor-pointer items-center gap-2 py-2 text-sm font-medium text-foreground hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
                      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted transition-transform [details[open]>summary>&]:rotate-180" />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
                      <span className="shrink-0 tabular-nums">{formatBaht(sum(lines), locale, region.currencyCode)}</span>
                    </summary>
                    <div className="overflow-x-auto pb-2 pl-4 sm:pl-6">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border text-left text-muted">
                            <th className="py-1 pr-3 font-normal">{e.date}</th>
                            <th className="py-1 pr-3 text-right font-normal">{e.amount}</th>
                            <th className="py-1 pr-3 font-normal">{c.supplier}</th>
                            <th className="py-1 pr-3 font-normal">{e.note}</th>
                            <th className="py-1 font-normal">{e.receipt}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {[...lines].sort((a, b) => a.date.localeCompare(b.date)).map((l, i) => (
                            <tr key={i} className="border-b border-border align-top">
                              <td className="py-1 pr-3 whitespace-nowrap">{l.datePrecision === "day" ? formatDate(l.date, locale) : `${l.date} (${e.monthOnlyMark})`}</td>
                              <td className="py-1 pr-3 text-right whitespace-nowrap tabular-nums">{formatBaht(l.amount ?? 0, locale, region.currencyCode)}</td>
                              <td className="py-1 pr-3">{l.supplier || e.noSupplier}</td>
                              <td className="py-1 pr-3">{l.note}</td>
                              <td className="py-1">{receipts(l)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground">
              {c.donations}: {formatBaht(given, locale, region.currencyCode)}
            </h2>
            <a href={exportHref("donations")} className={button}>
              {c.downloadDonations}
            </a>
            {pack.receipts.length === 0 ? (
              <p className="text-sm text-muted">{c.noDonations}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-muted">
                      <th className="py-1 pr-3 font-normal">{c.number}</th>
                      <th className="py-1 pr-3 font-normal">{c.issued}</th>
                      <th className="py-1 pr-3 font-normal">{c.donor}</th>
                      <th className="py-1 text-right font-normal">{e.amount}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pack.receipts.map((r) => (
                      <tr key={r.id} className={`border-b border-border align-top ${r.voided ? "text-muted" : ""}`}>
                        <td className="py-1 pr-3 whitespace-nowrap">
                          <a href={`/management/donations/receipts/${r.id}/pdf`} target="_blank" rel="noreferrer" className="text-primary underline">
                            {r.number}
                          </a>
                        </td>
                        <td className="py-1 pr-3 whitespace-nowrap">{formatDate(r.issuedOn, locale)}</td>
                        <td className="py-1 pr-3">
                          {r.donorName}
                          {r.voided && <span className="block text-xs">{c.voided(r.voidReason ?? "")}</span>}
                        </td>
                        <td className={`py-1 text-right whitespace-nowrap tabular-nums ${r.voided ? "line-through" : ""}`}>{r.total > 0 ? formatBaht(r.total, locale, region.currencyCode) : c.inKind}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <p className={`${notice} text-muted`}>
        <span className="font-medium text-foreground">{e.basisLead}</span> {e.basis}
      </p>
    </main>
  );
}
