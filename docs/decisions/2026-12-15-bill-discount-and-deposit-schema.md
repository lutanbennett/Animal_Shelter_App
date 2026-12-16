# Bill discount and deposit: schema (0543), and what the app half must do

Backlog `#bdisc` t1 and `#bdpst` t2 + t3, one migration because both relax the same amount checks of `0526`. Lutan chose shape (a) for deposits on 2026-12-15: two bills and a Deposit kind netting to zero.

## What 0543 does

- **Two kinds**, `discount` ("Discount", sort 80) and `deposit` ("Deposit", sort 85), VAT preset `none`, seeded for every shelter and by `seed_shelter_defaults()`.
- **A negative line is allowed for those two kinds only.** The table check `amount >= 0` is gone and `bill_lines_rules` refuses a negative line of any other kind: `bill.negative_line_kind`. A check cannot see the kind, so the rule had to move to the trigger.
- **A negative bill total is allowed only when a line of the bill settles a deposit** (`bill.negative_needs_deposit`, judged at commit beside the lines-add-up rule). The narrower rule, as recommended: an accidental minus is otherwise indistinguishable from a refund.
- **The link is on the LINE, not the bill:** `bill_lines.deposit_bill_id`, set only on a Deposit line (`bill.deposit_link_kind`), naming another live bill of the same shelter that holds a positive Deposit line (`bill.deposit_unknown`).
- `save_bill()` is 0527's body plus that one line field. `bill_lines_vat_sane` and `bills_vat_sane` compared VAT to a price assuming it was not negative; they now compare to `greatest(price, 0)`, so a negative line can carry no VAT (or a typed 0). **Negative VAT is `#bdisc` t4 and is not here.**

## Why the link is on the line: one deposit across several invoices

A single column on the final bill cannot say that one deposit was settled by three invoices of a long stay, nor that one invoice settled two deposits (a top-up). **A deposit may be settled by any number of final bills, and a final bill may settle any number of deposits**, because each *deposit applied* line names its own deposit. A deposit is **open while its own Deposit lines plus every line naming it do not add to zero**:

```sql
select d.id, sum(l.amount) as balance
from bills d join bill_lines l on l.bill_id = d.id or l.deposit_bill_id = d.id
where exists (select 1 from bill_lines x join bill_kinds k on k.id = x.kind_id where x.bill_id = d.id and k.key = 'deposit' and x.amount > 0)
  and l.kind_id in (select id from bill_kinds where key = 'deposit') group by d.id having sum(l.amount) <> 0;
```
That is `#bdpst` t4's report, next batch. It works for a maintenance bill's deposit as well as a vet one (t8): nothing here names an animal.

## Checked, not changed

- **`save_bill` VAT reconciliation:** lines sum to a header VAT only when a header figure is typed. A Discount or Deposit line carries no VAT, so a discounted receipt that prints VAT will not reconcile: this is exactly `#bdisc` t4 and stays that.
- **`expense_report` (0539 and predecessors):** reads bill lines and sums `l.amount` with no `> 0` filter, so negative lines and a negative-total month flow through as Lutan wants (`#bdpst` t7). Not run live, read only.
- **A negative remainder:** if lines sum to more than a negative total, `lines_over_total` refuses as before. If they sum to less, the remainder line is typed Unallocated and positive. A discount the person forgot to type cannot be silently absorbed into an Unallocated *negative* line, because that line would be refused.
- **Correcting a deposit bill after a settling line names it** is not blocked by the schema. If the correction removes its Deposit line, the settling lines keep their link. The app half should refuse that in the form.

## The app half must

1. Offer Discount and Deposit as ordinary kinds, and let the amount field take a minus **only** on those two (the database refuses the rest, the form should say so first).
2. On a Deposit line, offer **"settles deposit"**: a picker over this shelter's open deposits (bill, supplier, date, balance), which sends `deposit_bill_id` on the line in `save_bill`'s `p_lines`. The line amount defaults to minus the open balance.
3. Show the bill total as typed, allow it below zero only when such a line exists, and label that bill a **refund**.
4. **Never clamp or hide a negative month** (`#bdpst` t7).
5. Surface the four refusal keys (worded in `en.ts` and `th.ts` in this PR).

## The loader (`#bdisc` t3, `scripts/lib/bills-load.mjs`)

The lines sidecar is four columns. It needs: a negative `amount` on a line whose kind is `discount`; the `deposit` kind; and for a deposit-applied line, the id of the deposit bill. A deposit bill with no settling invoice in the data loads as an **open** deposit (`#bdpst` t5), which needs nothing more.

## Found, for the planner

The brief says `src/` is not this PR's. Four refusal keys had to be added to `src/lib/i18n/dictionaries/en.ts` and `th.ts`, because `check-sql-refusal-keys.mjs` fails the build without them. Thai wording is mine and worth a read by a Thai speaker.
