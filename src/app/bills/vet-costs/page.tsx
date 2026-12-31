import { ActionsBar, AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { BackLink } from "@/components/BackLink";
import { DateInput } from "@/components/DateInput";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { formatBahtExact, formatDate, todayIso } from "@/lib/format";
import { loadVetCosts, vetRange } from "@/lib/bills/vet-costs";

/**
 * /bills/vet-costs: veterinary care billed per animal over a date range (#orgcl t6). READ ONLY. The whole page asks bills.all,
 * the activity the bill_lines policy asks at read. The rule for what counts is in src/lib/bills/vet-costs.ts.
 */
export default async function VetCostsPage(props: PageProps<"/bills/vet-costs">) {
  const { supabase } = await requirePermission("bills.all");
  const { t, locale, region } = await getT();
  const c = t.bills.vetCosts;
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const { from, to } = vetRange(one(sp.from), one(sp.to), todayIso());
  const report = await loadVetCosts(supabase, locale, from, to, { visits: false });
  const csv = `/bills/vet-costs/export?from=${from}&to=${to}`;

  // Only a date the person set counts as a filter; the default range is said under the table.
  const tags = (["from", "to"] as const)
    .filter((k) => one(sp[k]))
    .map((k) => {
      const label = k === "from" ? t.bills.entry.chipFrom(formatDate(from, locale)) : t.bills.entry.chipUntil(formatDate(to, locale));
      const other = k === "from" ? "to" : "from";
      return { key: k, label, href: one(sp[other]) ? `/bills/vet-costs?${other}=${other === "from" ? from : to}` : "/bills/vet-costs", removeLabel: t.common.removeFilter(label) };
    });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <BackLink href="/bills">{c.back}</BackLink>
      <h1 className="text-2xl font-semibold">{c.title}</h1>
      <p className="text-sm text-muted">{c.subtitle}</p>
      <AdvancedFilters label={t.common.advancedFilters} badge={tags.length ? t.common.filtersOn(tags.length) : null}>
        <form key={`${from}|${to}`} method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            {c.from}
            <DateInput name="from" defaultValue={from} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {c.to}
            <DateInput name="to" defaultValue={to} />
          </label>
          <button type="submit" className="min-h-11 rounded bg-primary px-4 text-sm font-medium text-primary-foreground">
            {c.show}
          </button>
        </form>
      </AdvancedFilters>
      <FilterTags label={t.common.showing} tags={tags} />
      <ActionsBar label={t.common.actionsBar}>
        <div className="flex flex-wrap gap-2 lg:justify-end">
          {/* The export route asks bills.all, as this page does. */}
          <a href={csv} className="inline-flex min-h-11 items-center rounded border border-border px-4 text-sm text-foreground hover:bg-surface-hover">
            {c.download}
          </a>
        </div>
      </ActionsBar>
      {report.animals.length === 0 ? (
        <p className="text-sm text-muted">{c.none}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2">{c.animal}</th>
              <th className="py-2 text-right">{c.visits}</th>
              <th className="py-2 text-right">{c.billed}</th>
            </tr>
          </thead>
          <tbody>
            {report.animals.map((a) => (
              <tr key={a.residentId} className="border-b border-border">
                <td className="py-2 [overflow-wrap:anywhere]">{a.animal}</td>
                <td className="py-2 text-right tabular-nums">{a.visits}</td>
                <td className="py-2 text-right tabular-nums">{formatBahtExact(a.total, locale, region.currencyCode)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-medium">
              <td className="py-2">{c.total}</td>
              <td />
              <td className="py-2 text-right tabular-nums">{formatBahtExact(report.total, locale, region.currencyCode)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className="text-xs text-muted">{c.rule(formatDate(from, locale), formatDate(to, locale))}</p>
      {report.undated > 0 && <p className="text-xs text-muted">{c.undated(report.undated)}</p>}
    </main>
  );
}
