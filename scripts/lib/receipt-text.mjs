// The pure half of scripts/load-receipt-texts.mjs (#rcsim t1): what one reading of one receipt becomes, and what is left out.

// Salaries stay out of the system. Labour receipts (ค่าแรง, ค่าจ้าง) are bills like any other and are not matched here.
export const SALARY = /\b(salary|salaries|payroll|pay\s?slip|wage\s?slip)\b|เงินเดือน/i;
const SKIP_TYPES = new Set(["bank_slip", "salary_slip"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const unique = (list) => [...new Set(list)];
export const cleanPhones = (list) => unique(list.map((p) => String(p).replace(/[^\d+]/g, "")).filter((p) => p.replace(/\D/g, "").length >= 6));
export const cleanNames = (list) => unique(list.map((n) => String(n).replace(/\s+/g, " ").trim()).filter(Boolean));

/**
 * One entry of the input file: { attachment_id, type?, text?, phones?, shop_names? }. A value left out is null: the loader keeps what is
 * there. Returns { row } to write, { skip: reason }, or { error }.
 */
export function readEntry(e) {
  const id = String(e?.attachment_id ?? "");
  if (!UUID.test(id)) return { error: "attachment_id is not an id" };
  if (SKIP_TYPES.has(e.type)) return { skip: e.type };
  for (const k of ["phones", "shop_names"]) if (e[k] != null && !Array.isArray(e[k])) return { error: `${k} is not a list` };
  if (e.text != null && typeof e.text !== "string") return { error: "text is not a string" };
  const row = {
    attachment_id: id.toLowerCase(),
    text: e.text?.trim() || null,
    phones: e.phones ? cleanPhones(e.phones) : null,
    shop_names: e.shop_names ? cleanNames(e.shop_names) : null,
  };
  if (row.text === null && !row.phones && !row.shop_names) return { error: "nothing was read" };
  if (row.text && SALARY.test(row.text)) return { skip: "salary_slip" };
  return { row };
}
