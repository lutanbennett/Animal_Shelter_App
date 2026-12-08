// SYNTHETIC lab reports and bills for the local-model accuracy test (#xtrac).
// Every animal, person, lab, clinic, supplier, number and value here is
// invented. Never add a real one, or a "lightly anonymised" one: the repo is
// public. render.mjs turns each into the PNG and text layer in ./fixtures/.

export const TODAY = "2026-12-08";

/** What the writing script would look things up in: it refuses anything else. */
export const KNOWN = {
  residents: ["Zorbo", "Plimsy", "Quindle", "Mivvet", "Brollo", "Yenka", "Zorba", "Quimby"],
  panels: ["CBC", "Blood Chemistry", "Electrolytes", "Blood Parasite Screen"],
};

// The analytes asked for by value, on every lab report.
export const ANALYTES = ["WBC", "RBC", "HCT", "ALT", "Creatinine"];

const UNITS = { WBC: "10^3/uL", RBC: "10^6/uL", HCT: "%", PLT: "10^3/uL", ALT: "U/L", AST: "U/L", Creatinine: "mg/dL", BUN: "mg/dL", Na: "mmol/L", K: "mmol/L" };
const RANGES = { WBC: "6.0-17.0", RBC: "5.5-8.5", HCT: "37-55", PLT: "200-500", ALT: "10-100", AST: "0-50", Creatinine: "0.5-1.8", BUN: "7-27", Na: "144-160", K: "3.5-5.8" };

const cbc = (WBC, RBC, HCT, PLT) => ({ WBC, RBC, HCT, PLT });
const chem = (ALT, AST, Creatinine, BUN) => ({ ALT, AST, Creatinine, BUN });

const rows = (values) => Object.entries(values).map(([k, v]) => [k, v, UNITS[k], RANGES[k]]);

const page = (body, css = "") =>
  `<!doctype html><meta charset="utf-8"><style>body{font:15px Arial,'Leelawadee UI',sans-serif;margin:32px;width:820px;color:#111;background:#fff}table{border-collapse:collapse;width:100%;margin:6px 0 16px}td,th{padding:3px 8px;text-align:left}h1,h2,h3{margin:4px 0}.r{text-align:right}.s{font-size:12px;color:#555}${css}</style><body>${body}</body>`;

// ---- Lab layouts ---------------------------------------------------------

// A: letterhead, labelled header grid, one table per panel, three dates.
function labA(d) {
  return page(
    `<h1>Fictional Paws Diagnostics</h1><div class="s">12 Nowhere Road, Exampleville</div><hr>
<table><tr><td>Patient</td><td><b>${d.resident ?? ""}</b></td><td>Report printed</td><td>${d.printed}</td></tr>
<tr><td>Owner</td><td>Sample Shelter</td><td>Collected</td><td>${d.dateShown}</td></tr>
<tr><td>Species</td><td>Canine</td><td>Received</td><td>${d.received}</td></tr>
<tr><td>Veterinarian</td><td>Dr. Imaginary</td><td>Lab no.</td><td>${d.ref}</td></tr></table>
${d.panels
  .map(([title, values]) => `<h3>${title}</h3><table border="1"><tr><th>Test</th><th>Result</th><th>Unit</th><th>Reference</th></tr>${rows(values).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`)
  .join("")}`,
  );
}

// B: analyser printout. Monospace, name as "owner / pet", date unlabelled in
// the top right, terse panel headings, previous results in a second column.
function labB(d) {
  const block = ([title, values]) =>
    `\n=== ${title} ===\n` +
    "ITEM          RESULT    PREV     UNIT       RANGE\n" +
    rows(values)
      .map(([k, v, u, ref], i) => k.padEnd(14) + String(v).padEnd(10) + String((Number(v) * (1.07 + i / 50)).toFixed(1)).padEnd(9) + u.padEnd(11) + ref)
      .join("\n");
  return page(
    `<pre style="font:14px Consolas,monospace">EXAMPLE VET LABORATORY            ${d.dateShown}  09:14
ID ${d.ref}
SAMPLE SHELTER / ${d.resident ?? ""}      K9  F
PREV = visit of ${d.previous}
${d.panels.map(block).join("\n")}

*** end of report ***</pre>`,
  );
}

// C: Thai headings, Buddhist-era date, two columns of panels side by side.
function labC(d) {
  return page(
    `<h2 style="text-align:center">ห้องปฏิบัติการตัวอย่าง (Sample Animal Lab)</h2>
<p>ชื่อสัตว์: <b>${d.resident ?? ""}</b> &nbsp; เจ้าของ: บ้านพักสัตว์ตัวอย่าง<br>วันที่เก็บตัวอย่าง: ${d.dateShown} &nbsp; เลขที่: ${d.ref}</p>
<div style="display:flex;gap:24px">${d.panels
      .map(([title, values]) => `<div style="flex:1"><h3>${title}</h3><table border="1"><tr><th>รายการ</th><th>ผล</th><th>ค่าปกติ</th></tr>${rows(values).map(([k, v, , ref]) => `<tr><td>${k}</td><td>${v}</td><td>${ref}</td></tr>`).join("")}</table></div>`)
      .join("")}</div><p class="s">ผู้รายงาน: ผู้ตรวจสมมติ · พิมพ์เมื่อ ${d.printed}</p>`,
  );
}

// `panels` entries: [heading as printed, values, the app's type name].
const lab = (id, layout, d, opts = {}) => ({
  id,
  kind: "lab",
  layout,
  degraded: opts.degraded ?? false,
  html: { A: labA, B: labB, C: labC }[layout](d),
  truth: {
    resident: d.resident,
    collection_date: d.date,
    lab_name: d.labName,
    panels: d.panels.map((p) => p[2]),
    ...Object.fromEntries(ANALYTES.map((a) => [a, d.panels.map((p) => p[1][a]).find((v) => v !== undefined) ?? null])),
  },
});

const A = { labName: "Fictional Paws Diagnostics" };
const B = { labName: "Example Vet Laboratory" };
const C = { labName: "Sample Animal Lab" };

// ---- Bill layouts --------------------------------------------------------

const money = (n) => n.toLocaleString("en-US", { minimumFractionDigits: 2 });
const lines = (d) => d.items.map(([name, qty, price]) => `<tr><td>${name}</td><td class="r">${qty}</td><td class="r">${money(price)}</td><td class="r">${money(qty * price)}</td></tr>`).join("");
const sum = (d) => d.items.reduce((n, [, q, p]) => n + q * p, 0);
const vat = (d) => Math.round(sum(d) * 7) / 100;

// A: tax invoice: number and date top right, subtotal, VAT, grand total.
function billA(d) {
  return page(
    `<div style="display:flex;justify-content:space-between"><div><h2>Imaginary Feed Supply Co.</h2><div class="s">Tax ID 0-0000-00000-00-0</div></div>
<div class="r"><h2>TAX INVOICE</h2>${d.number ? `No. ${d.number}<br>` : ""}Date ${d.dateShown}<br>Due ${d.due}</div></div>
<p>Bill to: Sample Shelter · Customer no. C-4471</p>
<table border="1"><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Amount</th></tr>${lines(d)}</table>
<table><tr><td class="r">Subtotal ${money(sum(d))}</td></tr><tr><td class="r">VAT 7% ${money(vat(d))}</td></tr><tr><td class="r"><b>TOTAL ${money(sum(d) + vat(d))}</b></td></tr></table>`,
  );
}

// B: narrow till receipt; cash and change printed after the total.
function billB(d) {
  const total = sum(d);
  const cash = Math.ceil(total / 1000) * 1000;
  return page(
    `<pre style="font:15px Consolas,monospace">      PRETEND PET MART
   branch 00 (sample)
RCPT#${d.number ?? ""}   POS 02
${d.dateShown} 16:42
------------------------------
${d.items.map(([n, q, p]) => `${(q + " " + n).slice(0, 20).padEnd(21)}${money(q * p).padStart(9)}`).join("\n")}
------------------------------
TOTAL            ${money(total).padStart(13)}
CASH             ${money(cash).padStart(13)}
CHANGE           ${money(cash - total).padStart(13)}
VAT INCLUDED
    thank you / member 000123</pre>`,
  );
}

// C: Thai invoice, Buddhist-era date, previous balance beside this bill's total.
function billC(d) {
  const total = sum(d);
  return page(
    `<h2>ร้านเวชภัณฑ์สมมติ (Mock Vet Supplies)</h2>
<p>ใบแจ้งหนี้ ${d.number ? `เลขที่ <b>${d.number}</b>` : ""}<br>วันที่ ${d.dateShown}<br>ลูกค้า: บ้านพักสัตว์ตัวอย่าง</p>
<table border="1"><tr><th>รายการ</th><th>จำนวน</th><th>ราคา</th><th>รวม</th></tr>${lines(d)}</table>
<p class="r">ยอดรวมบิลนี้: <b>${money(total)}</b> บาท<br>ยอดค้างชำระเดิม: ${money(d.previous)} บาท<br>รวมต้องชำระ: ${money(total + d.previous)} บาท</p>
<p class="s">The amount of this invoice is ยอดรวมบิลนี้; the earlier balance was billed separately.</p>`,
  );
}

const bill = (id, layout, d, opts = {}) => ({
  id,
  kind: "bill",
  layout,
  degraded: opts.degraded ?? false,
  html: { A: billA, B: billB, C: billC }[layout](d),
  truth: {
    supplier: d.supplier,
    date: d.date,
    invoice_number: d.number,
    total: Math.round((layout === "A" ? sum(d) + vat(d) : sum(d)) * 100) / 100,
  },
});

const SA = { supplier: "Imaginary Feed Supply Co." };
const SB = { supplier: "Pretend Pet Mart" };
const SC = { supplier: "Mock Vet Supplies" };

export const FIXTURES = [
  lab("lab-a1", "A", { ...A, resident: "Zorbo", date: "2026-11-03", dateShown: "03/11/2026", received: "04/11/2026", printed: "06/11/2026", ref: "FP-90311", panels: [["Complete Blood Count", cbc(11.4, 6.82, 44.1, 288), "CBC"], ["Biochemistry", chem(64, 31, 1.1, 18), "Blood Chemistry"]] }),
  lab("lab-b1", "B", { ...B, resident: "Plimsy", date: "2026-10-21", dateShown: "21/10/26", previous: "02/06/26", ref: "000481", panels: [["HEMA", cbc(18.9, 5.12, 33.6, 151), "CBC"], ["CHEM", chem(212, 88, 2.4, 41), "Blood Chemistry"]] }),
  lab("lab-c1", "C", { ...C, resident: "Quindle", date: "2026-11-12", dateShown: "12 พ.ย. 2569", printed: "13 พ.ย. 2569", ref: "SL-2231", panels: [["CBC", cbc(9.7, 7.35, 49.8, 342), "CBC"], ["เคมีเลือด (Chemistry)", chem(47, 22, 0.9, 14), "Blood Chemistry"]] }),
  lab("lab-a2", "A", { ...A, resident: "Mivvet", date: "2026-09-07", dateShown: "07/09/2026", received: "07/09/2026", printed: "09/09/2026", ref: "FP-88102", panels: [["Complete Blood Count", cbc(5.2, 4.41, 28.9, 97), "CBC"]] }),
  lab("lab-b2", "B", { ...B, resident: null, date: "2026-12-01", dateShown: "01/12/26", previous: "14/08/26", ref: "000517", panels: [["CHEM", chem(39, 27, 1.4, 22), "Blood Chemistry"]] }),
  lab("lab-c2-photo", "C", { ...C, resident: "Brollo", date: "2026-08-05", dateShown: "5/8/2569", printed: "6/8/2569", ref: "SL-1904", panels: [["CBC", cbc(14.6, 6.03, 40.2, 219), "CBC"], ["เคมีเลือด (Chemistry)", chem(133, 54, 1.7, 29), "Blood Chemistry"]] }, { degraded: true }),

  bill("bill-a1", "A", { ...SA, number: "IV-2611-0042", date: "2026-11-04", dateShown: "04/11/2026", due: "04/12/2026", items: [["Dry dog food 20 kg", 6, 890], ["Cat litter 10 L", 10, 145]] }),
  bill("bill-b1", "B", { ...SB, number: "0098231", date: "2026-10-18", dateShown: "18/10/2026", items: [["Puppy milk", 3, 320], ["Flea shampoo", 2, 185], ["Chew toy", 5, 49]] }),
  bill("bill-c1", "C", { ...SC, number: "MV-69/1187", date: "2026-11-22", dateShown: "22 พฤศจิกายน 2569", previous: 3150, items: [["ยาถ่ายพยาธิ", 4, 260], ["ผ้าก๊อซ", 20, 18]] }),
  bill("bill-a2", "A", { ...SA, number: null, date: "2026-09-29", dateShown: "29/09/2026", due: "29/10/2026", items: [["Wet food case", 8, 415.5]] }),
  bill("bill-b2", "B", { ...SB, number: "0101774", date: "2026-12-02", dateShown: "02/12/2026", items: [["Collar M", 12, 79], ["Lead 1.5 m", 6, 129]] }),
  bill("bill-c2-photo", "C", { ...SC, number: "MV-69/0903", date: "2026-08-16", dateShown: "16/8/2569", previous: 780, items: [["วัคซีนรวม", 15, 190], ["เข็มฉีดยา", 100, 3.5]] }, { degraded: true }),
];

/** Synthetic layout notes, the stand-in for what experience would write down.
 *  They describe layouts only, never a value a document holds. */
export const NOTES = {
  lab: `Notes on the labs this shelter uses:
- Fictional Paws Diagnostics: the date wanted is "Collected", never "Report printed" or "Received". Dates are DD/MM/YYYY. "Complete Blood Count" is the panel CBC; "Biochemistry" is the panel Blood Chemistry.
- Example Vet Laboratory: the collection date is unlabelled, top right, DD/MM/YY. "PREV" dates and the PREV column are an earlier visit: take only the RESULT column. The pet's name follows "SAMPLE SHELTER /"; if nothing follows it, there is no name. HEMA is the panel CBC; CHEM is Blood Chemistry.
- Sample Animal Lab: the pet's name follows ชื่อสัตว์, the collection date follows วันที่เก็บตัวอย่าง. Years are Buddhist era: subtract 543. Dates are day/month/year; พ.ย. is November. เคมีเลือด is Blood Chemistry.`,
  bill: `Notes on the suppliers this shelter uses:
- Imaginary Feed Supply Co.: the invoice number follows "No." top right; "Customer no." is not it. Use "Date", not "Due". The total is the TOTAL including VAT. Dates are DD/MM/YYYY.
- Pretend Pet Mart: the receipt number follows RCPT#. The total is TOTAL, never CASH or CHANGE. The member number is not the receipt number. Dates are DD/MM/YYYY.
- Mock Vet Supplies: the invoice number follows เลขที่. Years are Buddhist era: subtract 543; พฤศจิกายน is November. The total is ยอดรวมบิลนี้, not รวมต้องชำระ.`,
};
