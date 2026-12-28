// The pure half of scripts/test-receipt-search.mjs (#rcsim t3 step 1): which receipts to test, and how the answers are counted.

/**
 * Up to n rows, spread across suppliers: every supplier gives one before any gives a second, and so on round by round.
 * Within a round the order, and within a supplier the choice, is by `key` (a hash), so it is repeatable and not by date.
 */
export function pickSpread(rows, n, key) {
  const by = new Map();
  for (const r of [...rows].sort((a, b) => key(a.attachment_id).localeCompare(key(b.attachment_id)))) by.set(r.supplier_id, [...(by.get(r.supplier_id) ?? []), r]);
  const out = [];
  for (let round = 0; out.length < n; round++) {
    const next = [...by.values()].map((l) => l[round]).filter(Boolean);
    if (!next.length) break;
    out.push(...next.slice(0, n - out.length));
  }
  return out;
}

// What a reading of a receipt carries: the groups the test reports.
export const groupOf = (q) => (q.phones.length ? "phone" : q.shop_names.length ? "nameOnly" : "neither");

/**
 * n items with each group in the same proportion as in the whole list (largest remainder). Rarest group first; within a group the
 * next one taken is from the supplier with the fewest taken so far (over all groups), ties by `key`.
 */
export function pickProportional(items, n, key) {
  const by = Map.groupBy(items, (i) => i.group);
  const shares = [...by].map(([g, l]) => ({ l, exact: (l.length * n) / items.length }));
  let spare = n - shares.reduce((a, s) => a + Math.floor(s.exact), 0);
  for (const s of [...shares].sort((a, b) => (b.exact % 1) - (a.exact % 1))) s.want = Math.floor(s.exact) + (spare-- > 0 ? 1 : 0);
  const taken = new Map();
  const out = [];
  for (const { l, want } of shares.sort((a, b) => a.l.length - b.l.length)) {
    const left = [...l].sort((a, b) => key(a.attachment_id).localeCompare(key(b.attachment_id)));
    for (let k = 0; k < want; k++) {
      let best = 0;
      for (let i = 1; i < left.length; i++) if ((taken.get(left[i].supplier_id) ?? 0) < (taken.get(left[best].supplier_id) ?? 0)) best = i;
      const [it] = left.splice(best, 1);
      taken.set(it.supplier_id, (taken.get(it.supplier_id) ?? 0) + 1);
      out.push(it);
    }
  }
  return out;
}

// The one receipt that stands for each supplier: most clues first (a phone, then a shop name, then the most text).
function bestSamples(texts, billOf, left) {
  const rank = (t) => [t.phones.length ? 1 : 0, t.shop_names.length ? 1 : 0, (t.receipt_text ?? "").length];
  const better = (a, b) => { const x = rank(a), y = rank(b), i = x.findIndex((v, k) => v !== y[k]); return i >= 0 && x[i] > y[i]; };
  const best = new Map();
  for (const t of texts) {
    const supplier = billOf.get(t.attachments.owner_id)?.supplier_id;
    if (!supplier || left.has(t.attachments.owner_id)) continue;
    if (!best.has(supplier) || better(t, best.get(supplier))) best.set(supplier, t);
  }
  return new Set([...best.values()].map((t) => t.attachments.owner_id));
}

const empty = () => ({ tested: 0, first: 0, topThree: 0, none: 0, findable: 0, findableFirst: 0, findableTopThree: 0 });

/**
 * Each listed receipt with saved text is asked about with its own bill left out. "Findable" means another saved receipt
 * belongs to the same supplier, so the search could have been right. Groups: what the receipt asked about carries.
 */
export async function score({ list, texts, bills, asked, suggest, onePerSupplier = false }) {
  const billOf = new Map(bills.map((b) => [b.id, b]));
  const textOf = new Map(texts.map((t) => [t.attachment_id, t]));
  const groups = { all: empty(), phone: empty(), nameOnly: empty(), neither: empty() };
  let notTested = 0;
  for (const item of list) {
    const own = textOf.get(item.attachment_id);
    const q = asked ? asked.get(item.attachment_id) : own;
    const bill = own && billOf.get(own.attachments.owner_id);
    if (!q || !bill) { notTested++; continue; }
    const twins = item.md5 ? list.filter((x) => x.md5 === item.md5 && x !== item).map((x) => textOf.get(x.attachment_id)?.attachments.owner_id).filter(Boolean) : [];
    const left = new Set([bill.id, ...twins]);
    if (onePerSupplier) {
      const keep = bestSamples(texts, billOf, left);
      for (const t of texts) if (!keep.has(t.attachments.owner_id)) left.add(t.attachments.owner_id);
    }
    const got = await suggest({ text: q.receipt_text, phones: q.phones, shopNames: q.shop_names }, { excludeBillIds: [...left] });
    const findable = texts.some((t) => !left.has(t.attachments.owner_id) && billOf.get(t.attachments.owner_id)?.supplier_id === bill.supplier_id);
    const at = got.findIndex((s) => s.supplierId === bill.supplier_id);
    const group = item.group ?? groupOf(q);
    for (const g of [groups.all, groups[group]]) {
      g.tested++;
      if (!got.length) g.none++;
      if (at === 0) g.first++;
      if (at >= 0) g.topThree++;
      if (findable) {
        g.findable++;
        if (at === 0) g.findableFirst++;
        if (at >= 0) g.findableTopThree++;
      }
    }
  }
  return { listed: list.length, notTested, groups };
}
