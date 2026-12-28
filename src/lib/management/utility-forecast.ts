import type { Labels } from "../i18n/labels";
import type { CashflowRow } from "./cashflow";
import type { FixedOutgoing } from "./fixed-outgoings";
import { monthSlices } from "./month-slices";

/** A row of utility_forecast_kinds() (0654). `is_parent` is the Utilities type itself. */
export type UtilityKind = {
  kind_id: string;
  label: string;
  labels: Labels;
  is_parent: boolean;
  /** null = no bill in the last six complete months. */
  monthly_average: number | string | null;
  billed_months: number;
};

const norm = (s: string) => s.trim().toLowerCase();

/** A kind's words in every language. */
function names(kind: UtilityKind): string[] {
  const other = Object.values((kind.labels as { label?: Record<string, string> } | null)?.label ?? {});
  return [kind.label, ...other].map(norm).filter(Boolean);
}

/**
 * Whether a typed line stands for this utility: it names the cost type, or its label is exactly the type's name in some
 * language (so an "Electricity" line typed without choosing a type is still not counted twice). A line for the Utilities
 * type itself stands for all of them.
 */
export function lineCovers(line: FixedOutgoing, kind: UtilityKind, parent: UtilityKind | undefined): boolean {
  return [kind, parent].some(
    (k) => !!k && (line.bill_kind_id === k.kind_id || (!line.bill_kind_id && names(k).includes(norm(line.label)))),
  );
}

export type UtilityForecast = {
  /** `cashflow_forecast`-shaped rows, category "utilities", one per month of the window. */
  rows: CashflowRow[];
  /** Types estimated from bills in at least one month of the window. */
  estimated: UtilityKind[];
  /** Types with bills that a typed line stands in for in at least one month. */
  typed: UtilityKind[];
};

/**
 * Each utility's monthly average, pro-rata by day like the fixed outgoings, left out of any month a typed line that
 * stands for it applies (the typed figure wins: a person chose it).
 */
export function utilityForecast(
  kinds: readonly UtilityKind[],
  lines: readonly FixedOutgoing[],
  from: string,
  to: string,
): UtilityForecast {
  const parent = kinds.find((k) => k.is_parent);
  const billed = kinds.filter((k) => Number(k.monthly_average) > 0);
  const estimated = new Set<UtilityKind>();
  const typed = new Set<UtilityKind>();
  const rows = monthSlices(from, to).map((slice): CashflowRow => {
    const month = `${slice.from.slice(0, 7)}-01`;
    const [y, m] = month.split("-").map(Number);
    const share = (Number(slice.to.slice(8)) - Number(slice.from.slice(8)) + 1) / new Date(Date.UTC(y, m, 0)).getUTCDate();
    const applying = lines.filter(
      (l) => l.active && (!l.starts_on || l.starts_on <= month) && (!l.ends_on || l.ends_on >= month),
    );
    let amount = 0;
    for (const kind of billed) {
      if (applying.some((l) => lineCovers(l, kind, kind.is_parent ? undefined : parent))) {
        typed.add(kind);
        continue;
      }
      estimated.add(kind);
      amount += Number(kind.monthly_average) * share;
    }
    return { category: "utilities", month, amount: Math.round(amount * 100) / 100, basis: "estimated", missing_prices: 0 };
  });
  return { rows, estimated: [...estimated], typed: [...typed] };
}
