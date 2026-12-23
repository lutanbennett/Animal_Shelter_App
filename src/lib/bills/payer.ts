// Who paid a bill with their own money (0553, #stexp). One value for both kinds, so a form has one select:
// "" is the shelter, else "user:<id>" or "contact:<id>". Client-safe.

export type Payee = { kind: "user" | "contact"; id: string; name: string; current: boolean; /** Set by loadPayees(), to tell two people with one name apart. */ email?: string };

export const payerKey = (kind: string | null | undefined, id: string | null | undefined) => (kind && id ? `${kind}:${id}` : "");

export const payerOfColumns = (contactId: string | null, userId: string | null) => (userId ? payerKey("user", userId) : payerKey("contact", contactId));

/** Both keys, always together: save_bill() sets both when either is sent, and leaves the payer alone when neither is. */
export function payerColumns(payer: string) {
  const [kind, id] = payer.split(":");
  return { paid_by_user_id: kind === "user" ? (id ?? "") : "", paid_by_contact_id: kind === "contact" ? (id ?? "") : "" };
}

type Row = { payee_kind: "user" | "contact"; payee_id: string; name: string; is_current: boolean };
export const toPayees = (rows: unknown): Payee[] => ((rows ?? []) as Row[]).map((r) => ({ kind: r.payee_kind, id: r.payee_id, name: r.name, current: r.is_current }));
