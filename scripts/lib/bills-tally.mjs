// The bills tally at the top of the backlog page: counts only, never an amount, a name or a bill number.
// Pure, so it can be tested; scripts/bills-tally.mjs reads the database and the private lists and calls computeTally().

/**
 * @param bills        [{ id }] live (not voided) bills of the shelter
 * @param files        [{ owner_id, purpose, file_name }] attachments on bills
 * @param photos       [{ photo, billNo }] every receipt photo collected
 * @param stillToLoad  [{ bill, loaded? }] bills known about and not in the app when the list was made
 * @param extra        [file name] receipts collected outside the photo set
 * @param writtenOff   [bill no] decided not to load: neither the bill nor its photo is counted
 */
export function computeTally({ bills, files, photos, stillToLoad = [], extra = [], writtenOff = [] }) {
  const live = new Set(bills.map((b) => b.id));
  const on = files.filter((f) => live.has(f.owner_id));
  const receipts = on.filter((f) => f.purpose === "bill");
  const names = receipts.map((f) => (f.file_name ?? "").toLowerCase());
  // The app stores "<yymmdd> - Bill - <original name>" (uploadFileName), so the original name is the end of the stored one.
  const attached = (name) => names.some((n) => n === name.toLowerCase() || n.endsWith(` - ${name.toLowerCase()}`));
  const off = new Set(writtenOff.map(String));

  const counted = photos.filter((p) => !off.has(String(p.billNo))).map((p) => ({ bill: String(p.billNo), name: p.photo, on: attached(p.photo) }));
  // A held-back bill is in once somebody marks it loaded, or once its photo hangs on a bill (which only an existing bill can have).
  const photoOn = new Set(counted.filter((p) => p.on).map((p) => p.bill));
  const billsLeft = stillToLoad.filter((b) => !off.has(String(b.bill)) && !b.loaded && !photoOn.has(String(b.bill))).length;

  const receiptsIn = counted.filter((p) => p.on).length + extra.filter(attached).length;
  const withReceipt = new Set(receipts.map((f) => f.owner_id)).size;
  const withSlip = new Set(on.filter((f) => f.purpose === "payment_slip").map((f) => f.owner_id)).size;
  return {
    bills: { loaded: live.size, left: billsLeft },
    receipts: { loaded: receiptsIn, left: counted.length + extra.length - receiptsIn, billsWithout: live.size - withReceipt },
    slips: { loaded: withSlip, left: live.size - withSlip },
  };
}

const n = (v) => Number(v).toLocaleString("en-GB");
// Never 100% while something is left, and never 0% once something is in.
export function percent(loaded, left) {
  if (!left) return 100;
  const p = Math.round((loaded / (loaded + left)) * 100);
  return Math.min(99, loaded ? Math.max(1, p) : 0);
}

/** The panel, or "" when there is no tally file (every other checkout, and once the loading is finished and the file is removed). */
export function tallyHtml(t) {
  if (!t) return "";
  const row = (title, { loaded, left }, leftWord, note) => {
    const p = percent(loaded, left);
    return (
      `<li><div class="bt-h"><b>${title}</b><span><strong>${n(loaded)}</strong> loaded</span>` +
      `<span><strong>${n(left)}</strong> ${leftWord}</span><span class="bt-p">${p}%</span></div>` +
      `<div class="bar"><i style="width:${p}%"></i></div><p>${note}</p></li>`
    );
  };
  return (
    `<style>#bills-tally ul{list-style:none;margin:0;padding:4px 14px;background:var(--surface);border:1px solid var(--border);border-radius:10px;box-shadow:var(--shadow)}` +
    `#bills-tally li{padding:12px 0}#bills-tally li+li{border-top:1px solid var(--border)}` +
    `.bt-h{display:flex;flex-wrap:wrap;gap:2px 16px;align-items:baseline;font-variant-numeric:tabular-nums}.bt-h b{flex:1 0 100%;font-weight:600}.bt-h .bt-p{margin-left:auto;color:var(--muted)}` +
    `#bills-tally p{margin:6px 0 0;color:var(--muted);font-size:13px}</style>\n` +
    `<section id="bills-tally">\n  <h2>Bills loading <span class="count">live app, counted ${t.asOf}</span></h2>\n  <ul>` +
    row("Bills", t.bills, "not loaded", "Not loaded: the bills held back or waiting for a copy.") +
    row("Receipts", t.receipts, "not loaded", `Photos and files collected so far. Of the bills already loaded, ${n(t.receipts.billsWithout)} have no receipt attached yet.`) +
    row("Bank payment slips", t.slips, "bills without one", "Counted by bill. A bill paid in cash never gets a slip, so this one may not reach 100%.") +
    `</ul>\n</section>\n`
  );
}
