# A payment slip waits in the Bills inbox (#bphfl t14, t15)

Lutan, 2026-12-18: payments are subordinate to bills. A slip may load in bulk, waits until it is attached to a bill, and never makes a bill.

**Store: `bills_inbox`, not `held_files`.** `held_files` (0561, 0565, 0572) holds a file while Drive is disconnected, which is a storage fault, not a review step. `bills_inbox` is already "a document waiting to become a bill", already has the recorder/reviewer cards, its files already follow the card (attachments `bill_inbox`), and `finalise_bill_card` already moves them onto a bill. A slip is the same shape with a different exit, so the smallest change is a marker (`is_slip`) and a different exit.

**0574:** `is_slip`, `slip_payee` (optional text typed when marking), `mark_bill_card_slip()` (card's own recorder or bills.all), `attach_slip_to_bill()` (bills.all, the card that reads and finalises the queue). Attaching moves the card's files onto the bill as `purpose = 'payment_slip'` and stamps `bill_id`. A before-update trigger refuses `bill_id` on a slip unless attach set it, so `finalise_bill_card()` on a slip fails whole: no path turns a slip into a bill. No new card.

**t15 stays open: a card decision.** The confirm act asks `bills.all`; `supplier_payees` is written only by `suppliers.directory`, and a definer function that inserts on confirm would widen that table to every `bills.all` holder. Not done by this stream. Options:
1. **(Recommended) Offer it, don't write it:** on confirm, if the typed payee is new for the bill's supplier and the person also holds `suppliers.directory`, show "Remember this name for this supplier" and insert as that person (RLS already allows it). No policy change; a holder of only `bills.all` just doesn't see it.
2. A definer function inserts `source='learned'` on confirm for any `bills.all` holder (insert only). Learns most, but lets one card write another card's table.
3. Add a narrow insert-learned policy for `bills.all` (`source='learned'` only). Same widening, in policy form.
The payee string comes from `bills_inbox.slip_payee`, which a person types when marking (nothing else on a slip row carries one today).
