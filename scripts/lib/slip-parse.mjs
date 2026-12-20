// Parses the plain text Google Drive reads off a payment slip image (two bank layouts) into fields.
// Pure: text in, fields out. Leaves a field EMPTY rather than guess; every problem is named in `flags`.
// Tested on INVENTED text only (scripts/lib/slip-parse.test.mjs): real slip text never goes in the repository.
import { parseAmount } from "../../src/lib/bills/slip-match.ts";
import { parsePrintedDate } from "./printed-date.mjs";

const NOISE = /^(k\+|kbank|k bank|kasikornbank|bangkok bank|krungthai|scb|from|to|fee|amount|note|transfer completed|transaction successful|win|_+|prompt\s?pay|promptpay id.*|x[x-]+\d*|[xX\d-]{6,})$/i;
const ACCOUNT = /[\dxX*]{3,}-[\dxX*]-[\dxX*]{3,}/;
const STOP = /^(fee|note|merchant id|biller id|service code|customer no|ref\.?\s*\d|ref\.?\s*:|bank reference no)/i;
const AMOUNT_LINE = /^([\d][\d.,\s]*)\s*(THB|Baht|บาท)$/i;
const CANONICAL = /^\d{1,3}(,\d{3})*\.\d{2}$|^\d+\.\d{2}$/;
const DATE_LINE = /(\d{1,2})\s+([A-Za-z]{3,9}\.?|[\u0E00-\u0E7F.]{3,12})\s+(\d{2,4})[,\s]+(\d{1,2}):(\d{2})\s*(AM|PM)?/i;
const THAI_MONTH = /[\u0E00-\u0E7F]/;

/** Kbank ids are 12 digits, 3 letters, 5 characters. OCR reads 0 as O and 1 as I or l; the digit positions are fixed, so repair those. */
export function fixKbankId(s) {
  const d = (c) => (/[Oo]/.test(c) ? "0" : /[Il]/.test(c) ? "1" : c);
  const head = [...s.slice(0, 12)].map(d).join("");
  const tail = [...s.slice(15)].map(d).join("");
  return head + s.slice(12, 15).toUpperCase() + tail;
}

export function parseSlipText(text, { fileDate = "", today = new Date().toISOString().slice(0, 10) } = {}) {
  const out = { amount: "", amountRaw: "", amountFlag: "", date: "", printedDate: "", dateFlag: "", time: "", payee: "", note: "", reference: "", bankRef: "", bankLayout: "", flags: [] };
  const lines = String(text || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const flag = (f) => out.flags.push(f);
  if (!lines.length) { flag("no text read"); return out; }
  const bangkok = lines.some((l) => /^bank reference no|^transaction reference/i.test(l));
  const kbank = !bangkok && lines.some((l) => /^transaction id\s*:?/i.test(l) || /^k\+$/i.test(l));
  out.bankLayout = bangkok ? "bangkok" : kbank ? "kbank" : "unknown";
  if (!bangkok && !kbank) flag("layout not recognised");

  // ---- amount ----
  let raw = "";
  if (bangkok) {
    const i = lines.findIndex((l) => /^amount$/i.test(l));
    const l = i >= 0 ? lines.slice(i + 1, i + 3).find((x) => AMOUNT_LINE.test(x)) : null;
    if (l) raw = AMOUNT_LINE.exec(l)[1].replace(/\s/g, "");
  } else {
    const vals = lines.map((l) => AMOUNT_LINE.exec(l)).filter(Boolean).map((m) => m[1].replace(/\s/g, ""));
    // the layout prints the amount, then the fee; with one value alone we cannot tell which it is
    if (vals.length >= 2) raw = vals[0];
    else if (vals.length === 1) { flag("amount: only one value, fee not seen"); raw = vals[0]; }
  }
  out.amountRaw = raw;
  if (raw) {
    const n = parseAmount(raw);
    if (n !== null && n > 0) out.amount = n.toFixed(2);
    else flag("amount: unreadable or zero");
    if (!CANONICAL.test(raw)) { out.amountFlag = "odd separators"; flag("amount: odd separators (" + (raw.split(/[.,]/).length - 1) + ")"); }
    if (n !== null && n >= 1_000_000) flag("amount: over a million");
  } else flag("amount: not found");

  // ---- date and time ----
  const dl = lines.map((l) => DATE_LINE.exec(l)).find(Boolean);
  if (dl) {
    let [, d, mon, yr, hh, mm, ap] = dl;
    let year = yr;
    if (THAI_MONTH.test(mon) && yr.length === 2) year = "25" + yr;
    try {
      out.printedDate = parsePrintedDate(`${d} ${mon} ${year}`, { today }).iso;
    } catch { flag("date: printed date refused"); }
    let h = Number(hh); if (ap) { h = h % 12 + (/pm/i.test(ap) ? 12 : 0); }
    out.time = `${String(h).padStart(2, "0")}:${mm}`;
  } else flag("date: not found on the slip");
  out.date = fileDate || out.printedDate;
  if (fileDate && out.printedDate && fileDate !== out.printedDate) {
    const diff = Math.abs((Date.parse(fileDate) - Date.parse(out.printedDate)) / 864e5);
    out.dateFlag = `file name says ${fileDate}, slip says ${out.printedDate}`;
    if (diff > 1) flag("date: file name and slip disagree by " + Math.round(diff) + " days");
    else out.dateFlag = "";
  }
  if (!fileDate && !out.printedDate) flag("date: none");

  // ---- reference ----
  if (bangkok) {
    const i = lines.findIndex((l) => /^transaction reference/i.test(l));
    const l = i >= 0 ? lines.slice(i, i + 3).map((x) => x.replace(/^transaction reference\s*:?\s*/i, "")).find((x) => /^[A-Za-z0-9]{16,}$/.test(x) && (x.match(/\d/g) || []).length >= 12) : null;
    if (l) out.reference = l;
    const bi = lines.findIndex((x) => /^bank reference no/i.test(x));
    const b = bi >= 0 ? lines.slice(bi, bi + 3).map((x) => x.replace(/^bank reference no\.?\s*:?\s*/i, "")).find((x) => /^\d{4,}$/.test(x)) : null;
    if (b) out.bankRef = b;
  } else if (kbank) {
    const l = lines.find((x) => /^\d{10,13}[A-Za-z]{3}[A-Za-z0-9]{4,6}$/.test(x) && (x.match(/\d/g) || []).length >= 12);
    if (l) out.reference = fixKbankId(l);
  }
  if (!out.reference) flag("reference: not found");

  // ---- payee and note ----
  if (bangkok) {
    const accts = lines.map((l, i) => (ACCOUNT.test(l) ? i : -1)).filter((i) => i >= 0);
    const feeAt = lines.findIndex((l) => /^fee$/i.test(l));
    if (accts.length >= 1) {
      // after the sender (name, account, bank): the payee up to the second account line, or, for a merchant or biller, up to its reference lines
      const blk = []; let personEnd = false;
      const rest = lines.slice(accts[0] + 1, feeAt > accts[0] ? feeAt : undefined);
      if (rest.length && /bank/i.test(rest[0])) rest.shift();
      for (let l of rest) {
        l = l.replace(/\s*(biller id|service code)\s*:?.*$/i, "").trim();
        if (!l) continue;
        if (ACCOUNT.test(l)) { const pre = l.replace(ACCOUNT, "").trim(); if (/[A-Za-z\u0E00-\u0E7F]/.test(pre)) blk.push(pre); personEnd = true; break; }
        if (STOP.test(l)) break;
        if (NOISE.test(l) || /bank$/i.test(l) || !/[A-Za-z\u0E00-\u0E7F]/.test(l) || /\d{8,}/.test(l)) continue;
        blk.push(l);
      }
      out.payee = blk.join(" ").replace(/^\d\s+/, "").replace(/\s*service code.*$/i, "").replace(/\bwww\.?\s*/i, "").replace(/^([a-z]{1,3}\s)+/, "").replace(/^[A-Z]\s+(?=[A-Z]{2})/, "");
      if (out.payee && !personEnd) flag("payee: merchant block, check it");
    }
    const ni = lines.findIndex((l) => /^note$/i.test(l));
    const ri = lines.findIndex((l) => /^bank reference no/i.test(l));
    if (ni >= 0 && ri > ni) out.note = lines.slice(ni + 1, ri).join(" ");
  } else if (kbank) {
    const a = lines.findIndex((l) => ACCOUNT.test(l));
    const end = lines.findIndex((l) => /^transaction id/i.test(l));
    if (a >= 0 && end > a) {
      out.payee = lines.slice(a + 1, end)
        .filter((l) => /[A-Za-z\u0E00-\u0E7F]/.test(l) && !/\d{6,}/.test(l) && !NOISE.test(l) && !ACCOUNT.test(l) && !/^note\s*:/i.test(l))
        .join(" ");
    }
    const n = lines.find((l) => /^(note|memo)\s*:/i.test(l));
    if (n) out.note = n.replace(/^(note|memo)\s*:\s*/i, "");
  }
  out.payee = out.payee.trim().replace(/\s+(BBL|KBANK|SCB|KTB|TTB|BAY|GSB)$/, "");
  if (out.payee.length > 60) flag("payee: unusually long, check it");
  if (!out.payee) flag("payee: not found");
  return out;
}
