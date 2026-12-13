/**
 * The Expenses accordion's grouping (#expac): the same lines read month then type, type then month, or type then supplier then month. It takes lines and knows
 * nothing about where they came from, so a change to what a line is (one per bill line, a supplier level) stays on the page's side
 * or adds one level here. A child type is never a group beside its parent: `type` is the top type, and `sub` splits it inside.
 * A supplier is grouped by its key, never its name. Lines with no supplier are one group, last, and are never left out.
 */
export type ExpenseLine<T> = {
  month: string; // yyyy-mm
  type: string; // the top-level type's label
  sub: string[]; // the labels below the top group, down to the type the bill was filed on; empty when it is the top one
  supplierId: string | null;
  supplier: string; // the supplier's name, or the page's words for none
  billId: string; // a bill with several lines counts as one bill
  amount: number;
  monthOnly: boolean; // dated only to the month: it has no day
  value: T;
};

export type ExpenseLevel = "month" | "type" | "supplier";

export type ExpenseGroup<T> = {
  key: string; // month, type label, or supplier id ("" for none)
  label: string; // the supplier's name on a supplier level, else the key
  total: number;
  monthOnlyBills: number;
  monthOnlySum: number;
  children: ExpenseGroup<T>[]; // the next level down; empty on the last level
  lines: ExpenseLine<T>[]; // last level only: the lines filed on the type itself
  subs: ExpenseGroup<T>[]; // last level only: one per child group, each with its own lines and subs
};

function bucket<T>(lines: ExpenseLine<T>[], keyOf: (l: ExpenseLine<T>) => string) {
  const map = new Map<string, ExpenseLine<T>[]>();
  for (const line of lines) {
    const k = keyOf(line);
    const list = map.get(k);
    if (list) list.push(line);
    else map.set(k, [line]);
  }
  return [...map.entries()];
}

function group<T>(key: string, lines: ExpenseLine<T>[]): ExpenseGroup<T> {
  const only = lines.filter((l) => l.monthOnly);
  return {
    key,
    label: key,
    total: lines.reduce((n, l) => n + l.amount, 0),
    monthOnlyBills: new Set(only.map((l) => l.billId)).size,
    monthOnlySum: only.reduce((n, l) => n + l.amount, 0),
    children: [],
    lines: [],
    subs: [],
  };
}

/** Months newest first, types and suppliers by name. Lines keep the order they were given in. */
export function groupExpenses<T>(lines: ExpenseLine<T>[], levels: ExpenseLevel[]): ExpenseGroup<T>[] {
  const [level, ...rest] = levels;
  const name = (list: ExpenseLine<T>[]) => (list[0].supplierId === null ? null : list[0].supplier);
  return bucket(lines, (l) => (level === "supplier" ? (l.supplierId ?? "") : l[level]))
    .sort(([a, listA], [b, listB]) => {
      if (level === "month") return b.localeCompare(a);
      if (level === "type") return a.localeCompare(b);
      const [x, y] = [name(listA), name(listB)];
      return x === null ? 1 : y === null ? -1 : x.localeCompare(y);
    })
    .map(([key, list]) => {
      const g = group(key, list);
      if (level === "supplier") g.label = list[0].supplier;
      if (rest.length > 0) g.children = groupExpenses(list, rest);
      else {
        g.lines = list.filter((l) => l.sub.length === 0);
        g.subs = subGroups(list, 0);
      }
      return g;
    });
}

function subGroups<T>(lines: ExpenseLine<T>[], depth: number): ExpenseGroup<T>[] {
  return bucket(lines.filter((l) => l.sub.length > depth), (l) => l.sub[depth])
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({ ...group(key, list), lines: list.filter((l) => l.sub.length === depth + 1), subs: subGroups(list, depth + 1) }));
}

export type TypeTotal = { path: string[]; total: number; bills: number };

/** One subtotal per group and type, parent first: a group's figure includes everything under it. A bill counts once per row. */
export function typeTotals<T>(lines: ExpenseLine<T>[]): TypeTotal[] {
  const rows = new Map<string, { path: string[]; total: number; bills: Set<string> }>();
  for (const l of lines) {
    const full = [l.type, ...l.sub];
    for (let n = 1; n <= full.length; n++) {
      const path = full.slice(0, n);
      const key = JSON.stringify(path);
      const row = rows.get(key) ?? { path, total: 0, bills: new Set<string>() };
      row.total += l.amount;
      row.bills.add(l.billId);
      rows.set(key, row);
    }
  }
  const byPath = (a: string[], b: string[]) => {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const d = a[i].localeCompare(b[i]);
      if (d !== 0) return d;
    }
    return a.length - b.length;
  };
  return [...rows.values()].sort((a, b) => byPath(a.path, b.path)).map((r) => ({ path: r.path, total: r.total, bills: r.bills.size }));
}
