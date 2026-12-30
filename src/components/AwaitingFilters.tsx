import { DateInput } from "@/components/DateInput";
import { AdvancedFilters } from "@/components/FoldedBar";
/**
 * Type, date range and search for a list of records awaiting a document. A plain GET form, so the filter lives in the address
 * and a filtered list can be shared. Built to be reused by the review hub (#rvhub): it knows nothing about the page it sits on.
 */
export type AwaitingFilterLabels = {
  type: string; allTypes: string; types: Record<string, string>; from: string; to: string; search: string; searchHint: string; apply: string; clear: string;
};

export function AwaitingFilters({ action, values, labels, bar }: { action: string; values: { type: string; from: string; to: string; q: string }; labels: AwaitingFilterLabels; bar: { label: string; badge: string | null } }) {
  const field = "rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground";
  return (
    <form method="get" action={action} role="search" className="flex flex-col gap-3">
      <div key={values.q} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-xs text-muted">
          {labels.search}
          <input type="search" name="q" defaultValue={values.q} placeholder={labels.searchHint} className={`${field} w-full`} />
        </label>
        <button type="submit" className="min-h-11 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">{labels.apply}</button>
        <a href={action} className="inline-flex min-h-11 items-center text-sm text-muted underline">{labels.clear}</a>
      </div>
      <AdvancedFilters label={bar.label} badge={bar.badge}>
        <div key={`${values.type}|${values.from}|${values.to}`} className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-col gap-1 text-xs text-muted">
            {labels.type}
            <select name="type" defaultValue={values.type} className={field}>
              <option value="">{labels.allTypes}</option>
              {Object.entries(labels.types).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {labels.from}
            <DateInput name="from" defaultValue={values.from} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {labels.to}
            <DateInput name="to" defaultValue={values.to} className={field} />
          </label>
          <button type="submit" className="min-h-11 rounded-md border border-border px-3 text-sm text-foreground hover:bg-surface-hover">{labels.apply}</button>
        </div>
      </AdvancedFilters>
    </form>
  );
}
