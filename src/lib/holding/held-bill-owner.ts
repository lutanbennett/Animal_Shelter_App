/**
 * Where a held bill photo is filed (#hldrs t4), as a pure rule so each awkward case is tested (held-bill-owner.test.mjs). The drain reads the
 * card and the bill and asks this. It never answers "make a new card": a delivery's photo goes on the card or bill it was taken for, once.
 *
 *  - a waiting card still waiting: the photo is filed on the card;
 *  - a card finished into a bill before Drive came back: the photo follows it, onto that bill;
 *  - a rejected card: the photo is filed on the rejected card, where that card's other photos are kept;
 *  - a bill that was voided since: filed on it all the same, so the evidence stays with the record;
 *  - a card or bill that is gone: "gone", so the drain throws and the file keeps waiting with the reason in last_error. Never dropped silently.
 */
export type HeldBillTarget =
  | { kind: "bill"; id: string; reason: "bill" | "followed_card" | "voided_bill" }
  | { kind: "card"; id: string; reason: "card" | "rejected_card" }
  | { kind: "gone"; what: "card" | "bill" };

export function heldBillTarget(
  held: { type: "bill" | "bill_inbox"; id: string },
  card: { id: string; bill_id: string | null; rejected_at: string | null } | null,
  bill: { id: string; voided_at: string | null } | null,
): HeldBillTarget {
  if (held.type === "bill_inbox") {
    if (!card) return { kind: "gone", what: "card" };
    if (!card.bill_id) return { kind: "card", id: card.id, reason: card.rejected_at ? "rejected_card" : "card" };
    if (!bill) return { kind: "gone", what: "bill" };
    return { kind: "bill", id: bill.id, reason: bill.voided_at ? "voided_bill" : "followed_card" };
  }
  if (!bill) return { kind: "gone", what: "bill" };
  return { kind: "bill", id: bill.id, reason: bill.voided_at ? "voided_bill" : "bill" };
}
