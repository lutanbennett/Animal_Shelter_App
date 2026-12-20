/**
 * A slip that should probably never become a bill, read from the payee and note a person typed (#slgap t3). It WARNS, it does not
 * refuse: the person decides. General words only, English and Thai. A payment processor is read from the payees table, not here.
 */
export type SlipKind = "wages" | "personal" | "lump" | "gateway";

const WAGES = /\b(salary|salaries|wage|wages|payroll)\b|เงินเดือน|ค่าแรง|ค่าจ้าง/i;
const LUMP = /\b(reimburse|reimbursed|reimbursement|repay|repayment)\b|\b\d+\s+transactions?\b|เบิกคืน|คืนเงิน|หลายรายการ/i;
const PERSONAL = /\b(personal|private)\b|^\s*me\b|ส่วนตัว|ของฉัน/i;
const GATEWAY = /\b(gateway|payment processor)\b|2c2p|omise|ผ่านเกตเวย์/i;

export function slipKind(payee: string, note: string, processor = false): SlipKind | null {
  const text = `${payee}\n${note}`;
  if (WAGES.test(text)) return "wages";
  if (LUMP.test(text)) return "lump";
  if (PERSONAL.test(note) || PERSONAL.test(payee)) return "personal";
  if (processor || GATEWAY.test(text)) return "gateway";
  return null;
}
