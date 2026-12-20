// Fold each deposit row into the bill the deposit paid (#blimp t57). Pure: no database, no file, prints nothing.
//
// Lutan, 2026-12-20: the line items are the COST of a visit; a deposit is a PAYMENT against it and bought nothing of its own. So the visit is
// ONE bill at its full cost, paid by two payments, and the deposit's own row goes. Raising the discharge row to the full cost while leaving the
// deposit row in place would overstate the cost, so both edits happen in one step (applyFolds).
//
// Pairing is never by amount. A deposit is paired with a later bill of the SAME supplier account that names the SAME animal, and the pair
// is accepted only when that bill STATES a grand total equal to deposit + bill, to the satang, and exactly one bill qualifies. A deposit
// that does not close exactly has not been understood: it stays its own row and is listed (openDeposits).
//
// Counts and reasons only come out of here for printing; the rows themselves hold real names, so a caller must not print them to a log.

const DEPOSIT = /deposit|มัดจำ/i;
/** How far after a deposit its discharge may fall and still be the same admission. */
export const WINDOW_DAYS = 45;

const num = (s) => Number(String(s).replace(/,/g, ""));
const satang = (n) => Math.round(Number(n) * 100);

/** The animal a vet row names: the words after dog / cat / pet, up to a bracket, a case number, a comma or a colon. Lower-cased; "" when none. */
export function animalOf(description) {
  const m = /\b(?:dog|cat|pet)\s+([A-Za-z][A-Za-z ]*?)(?=\s*(?:\(|,|:|\d|CM-|inpatient|deposit|owner|\bAN\b|$))/i.exec(description);
  return m ? m[1].trim().toLowerCase() : "";
}

/** The grand total a description states ("grand total 14,442"), in satang, or null. A "for 931855+931856 = 3,530" style total is not read. */
export function statedTotal(description) {
  const m = /grand total\s+([\d,]+(?:\.\d{1,2})?)\s*(?:$|[;)·])/i.exec(description.trim());
  return m ? satang(num(m[1])) : null;
}

const dayNumber = (date) => (/^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / 86400000 : null);

/** "deposit 1,000, balance 1,500" inside one row whose amount is exactly their sum: two payments recorded as one row. */
export function depositAndBalance(description, amount) {
  const m = /deposit\s+([\d,]+(?:\.\d{1,2})?)\s*,?\s*balance\s+([\d,]+(?:\.\d{1,2})?)/i.exec(description);
  if (!m) return null;
  const [deposit, balance] = [satang(num(m[1])), satang(num(m[2]))];
  return deposit + balance === satang(amount) ? { deposit, balance } : null;
}

/**
 * rows: [{ line, date, amount, account, description }] (the import file's own line numbers; amount in baht).
 * Returns { folds, splits, openDeposits }, each with the line numbers and satang figures, and for openDeposits the reason.
 */
export function planFolds(rows) {
  const folds = [];
  const splits = [];
  const open = [];
  const taken = new Set();
  // A bill that SAYS it was paid out of a deposit is a bill, not a deposit; it is listed apart (paidFromDeposit) for a person to match.
  const isDeposit = (r) => DEPOSIT.test(r.description) && !depositAndBalance(r.description, r.amount) && !/paid from\b[^;]*deposit/i.test(r.description);
  for (const r of rows) {
    const two = DEPOSIT.test(r.description) ? depositAndBalance(r.description, r.amount) : null;
    if (two) splits.push({ line: r.line, deposit: two.deposit, balance: two.balance });
  }
  for (const d of rows.filter(isDeposit)) {
    const animal = animalOf(d.description);
    const when = dayNumber(d.date);
    if (!animal) { open.push({ line: d.line, amount: satang(d.amount), reason: "no animal is named on the deposit" }); continue; }
    if (when == null) { open.push({ line: d.line, amount: satang(d.amount), reason: "the deposit has no full date" }); continue; }
    const same = rows.filter((g) => g !== d && !isDeposit(g) && g.account === d.account && animalOf(g.description) === animal && (dayNumber(g.date) ?? -1) >= when && dayNumber(g.date) - when <= WINDOW_DAYS);
    const stated = same.filter((g) => statedTotal(g.description) !== null);
    if (!stated.length) { open.push({ line: d.line, amount: satang(d.amount), reason: same.length ? "the later bills of this animal at this supplier state no grand total" : "no later bill of this animal at this supplier" }); continue; }
    const closes = stated.filter((g) => statedTotal(g.description) === satang(d.amount) + satang(g.amount) && !taken.has(g.line));
    if (closes.length !== 1) { open.push({ line: d.line, amount: satang(d.amount), reason: closes.length ? "more than one bill closes the sum" : "no bill's stated grand total equals deposit plus bill" }); continue; }
    taken.add(closes[0].line);
    folds.push({ bill: closes[0].line, deposit: d.line, depositAmount: satang(d.amount), billAmount: satang(closes[0].amount), total: statedTotal(closes[0].description) });
  }
  return { folds, splits, openDeposits: open, paidFromDeposit: rows.filter((r) => /paid from\b[^;]*deposit/i.test(r.description)).map((r) => r.line) };
}

const money = (satangs) => (satangs / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Apply the plan to the parsed rows (importer's `good`), in ONE step: the bill takes its full cost and the deposit row leaves; a two-payments row
 * becomes two bills. Line numbers of every row that stays are unchanged, so every sidecar and the workbook's ids still point at the same bills.
 * The deposit's own date, amount and description (its receipt number) are kept in the bill's note, as its paper and its slip still exist.
 * Returns { good, droppedLines, newLines, linesToForget } and never mutates its input.
 */
export function applyFolds(good, plan) {
  const byLine = new Map(good.map((g) => [g.line, g]));
  const out = new Map(good.map((g) => [g.line, { ...g }]));
  const dropped = [];
  const newLines = [];
  const forget = [];
  for (const f of plan.folds) {
    const bill = out.get(f.bill);
    const dep = byLine.get(f.deposit);
    if (!bill || !dep) continue; // a row the importer rejected: nothing to fold into or out of
    if (satang(bill.amount) !== f.billAmount || satang(dep.amount) !== f.depositAmount) throw new Error(`fold of row ${f.bill}: the rows differ from the plan; re-plan from the same file`);
    bill.amount = (f.billAmount + f.depositAmount) / 100;
    bill.note = [bill.note, `Paid in two payments: deposit ${money(f.depositAmount)} on ${dep.dateColumns?.bill_date ?? "its own date"} (${dep.description ?? ""}) and ${money(f.billAmount)} on ${bill.dateColumns?.bill_date ?? "this bill's date"}.`].filter(Boolean).join(" · ");
    out.delete(f.deposit);
    dropped.push(f.deposit);
  }
  let next = Math.max(...good.map((g) => g.line), 1);
  for (const s of plan.splits) {
    const first = out.get(s.line);
    if (!first) continue;
    forget.push(s.line);
    const second = { ...first, line: ++next, amount: s.balance / 100, invoiceNumber: null, remainder: first.remainder, note: `Balance paid for the same purchase as row ${s.line} (${first.description ?? ""})` };
    first.amount = s.deposit / 100;
    first.note = [first.note, "Deposit part of a two-payment purchase: the balance is its own bill."].filter(Boolean).join(" · ");
    out.set(second.line, second);
    newLines.push(second.line);
  }
  return { good: [...out.values()].sort((a, b) => a.line - b.line), droppedLines: dropped, newLines, linesToForget: forget };
}

/** The import file's raw rows (header first) as the planner wants them; line = the file's own line number, header being line 1. */
export function foldRowsFromCsv(csvRows) {
  const h = csvRows[0];
  const at = (name) => h.indexOf(name);
  return csvRows.slice(1).map((c, i) => ({ line: i + 2, date: c[at("date")] ?? "", amount: Number(c[at("amount")]), account: c[at("account")] ?? "", description: c[at("description")] ?? "" })).filter((r) => Number.isFinite(r.amount));
}
