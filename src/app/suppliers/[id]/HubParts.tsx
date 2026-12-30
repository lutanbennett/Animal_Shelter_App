import Link from "@/components/Link";
import { appointmentStatusLabel, dietUnitLabel, doseUnitLabel } from "@/lib/i18n/enum-labels";
import { formatBaht, formatBahtExact, formatDate, formatMonth, formatYear } from "@/lib/format";
import { formatQuantity } from "@/lib/diets/options";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import type { Locale } from "@/lib/i18n/locales";
import type { supplierDeliveries, supplierOwed, supplierSpend, supplierVisits } from "./hub-data";

/**
 * The supplier hub (#mrhub t5), in the facility set-up layout: figures, then a section for each part with a link to the full
 * list it summarises. The page passes only the parts the login's cards open; a part it did not pass is not drawn.
 */
export function HubParts({
  t,
  locale,
  currency,
  supplierId,
  spend,
  owed,
  deliveries,
  visits,
  canBills,
  canClinic,
  canOpenVisits,
}: {
  t: Dictionary;
  locale: Locale;
  currency: string;
  supplierId: string;
  spend: Awaited<ReturnType<typeof supplierSpend>> | null;
  owed: Awaited<ReturnType<typeof supplierOwed>> | null;
  deliveries: Awaited<ReturnType<typeof supplierDeliveries>> | null;
  visits: Awaited<ReturnType<typeof supplierVisits>> | null;
  canBills: boolean;
  canClinic: boolean;
  canOpenVisits: boolean;
}) {
  const h = t.supplierHub;
  const figures = [
    spend && { label: h.spentIn(String(formatYear(spend.year, locale))), value: formatBaht(spend.thisYear, locale, currency) },
    spend && { label: h.spentIn(String(formatYear(spend.year - 1, locale))), value: formatBaht(spend.lastYear, locale, currency) },
    owed && { label: h.owed, value: formatBahtExact(owed.total, locale, currency) },
    deliveries && { label: h.lastDelivery, value: deliveries[0] ? formatDate(deliveries[0].received_at, locale) : h.never },
    visits && { label: h.visits, value: String(visits.count) },
  ].filter((f): f is { label: string; value: string } => !!f);
  if (figures.length === 0) return null;

  const more = (href: string, label: string) => (
    <Link href={href} className="inline-flex min-h-11 items-center self-start text-sm font-medium text-primary hover:underline">
      {label}
    </Link>
  );
  const listClass = "divide-y divide-border rounded border border-border bg-surface";

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {figures.map((x) => (
          <div key={x.label} className="rounded border border-border bg-surface p-3">
            <dt className="text-xs font-medium text-muted">{x.label}</dt>
            <dd className="text-2xl font-semibold text-foreground">{x.value}</dd>
          </div>
        ))}
      </dl>

      {spend && (
        <section className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-foreground">{h.spent}</h2>
          <p className="text-sm text-muted">{h.spentNote}</p>
          {more(`/management/expenses?year=${spend.year}&by=supplier`, h.toExpenses)}
          {canBills && more(`/bills/list?supplier=${supplierId}`, h.toBills)}
        </section>
      )}

      {owed && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{h.owed}</h2>
          <p className="text-sm text-muted">{h.owedNote}</p>
          {owed.rows.length === 0 ? (
            <p className="text-sm text-muted">{h.owedNone}</p>
          ) : (
            <ul className={listClass}>
              {owed.rows.map((r) => (
                <li key={r.bill_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="text-foreground">
                    {r.bill_date ? formatDate(r.bill_date, locale) : r.bill_period ? formatMonth(r.bill_period, locale, true) : h.noDate}
                    {r.payee_name ? ` · ${h.paidBy(r.payee_name)}` : ""}
                  </span>
                  <span className="font-medium tabular-nums">{formatBahtExact(Number(r.amount), locale, currency)}</span>
                </li>
              ))}
            </ul>
          )}
          {more("/bills/owed", h.toOwed)}
        </section>
      )}

      {deliveries && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{h.deliveries}</h2>
          {deliveries.length === 0 ? (
            <p className="text-sm text-muted">{h.deliveriesNone}</p>
          ) : (
            <ul className={listClass}>
              {deliveries.map((r) => {
                const unit = !r.unit ? "" : r.item_kind === "described" ? r.unit : r.item_kind === "medication" ? doseUnitLabel(t, r.unit) : dietUnitLabel(t, r.unit);
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="text-foreground">{t.deliveries.recent.line(r.name, formatQuantity(Number(r.quantity)), unit)}</span>
                    <span className="text-muted">{formatDate(r.received_at, locale)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {more(`/deliveries?supplier=${supplierId}`, h.toDeliveries)}
        </section>
      )}

      {visits && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{h.visits}</h2>
          {visits.rows.length === 0 ? (
            <p className="text-sm text-muted">{h.visitsNone}</p>
          ) : (
            <ul className={listClass}>
              {visits.rows.map((v) => {
                const text = [formatDate(v.appointment_date, locale), v.residents?.name ?? v.residents?.resident_code, v.reason, appointmentStatusLabel(t, v.status)].filter(Boolean).join(" · ");
                return (
                  <li key={v.id}>
                    {canOpenVisits ? (
                      <Link href={`/clinic-visits/${v.id}`} className="flex min-h-11 items-center px-3 py-2 text-sm text-foreground hover:bg-surface-hover">
                        {text}
                      </Link>
                    ) : (
                      <span className="block px-3 py-2 text-sm text-foreground">{text}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {canClinic && more(`/clinics/${supplierId}`, h.toClinic)}
        </section>
      )}
    </>
  );
}
