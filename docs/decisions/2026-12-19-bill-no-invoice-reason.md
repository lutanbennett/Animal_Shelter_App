# A bill's "no invoice" reason (0580): the first stored exception to 0577's derived mark

**Lutan, 2026-12-19.** Two rulings, one mechanism: *"stamp the imports as history"* (`#blimp` t56, answering `#nodoc` t46) and *"a declaration that the invoice will never come for a Bill that has a payment slip is acceptable"* (`#slgap` t5). This file is `#slgap` t6.

## The exception, stated so nobody removes it as an inconsistency
0577's header says the awaiting-document mark is *derived, never stored*, so it clears itself and cannot go stale. `bills.no_invoice_reason` is **stored state beside that mark, on purpose**, and the first deliberate exception to it. The mark is otherwise unchanged: still derived from the absence of a `purpose = 'bill'` file, still blocking nothing. The only change is one extra exclusion in the bills arm: `b.no_invoice_reason is null`.

## What it is
Columns on `bills`: `no_invoice_reason` (`history` | `lost` | `damaged` | `never_issued`, check-constrained), `no_invoice_declared_by` (uuid), `no_invoice_declared_at`, `no_invoice_note`.
- `history` needs no slip (an imported bill has none; it claims nobody paid on the day).
- `lost`, `damaged`, `never_issued` need a `payment_slip` attachment on the bill, enforced by a trigger (`bill.no_invoice_needs_slip`, errcode `23514`). **`never_issued` requiring a slip is the planner's reading of Lutan's sentence "for a Bill that has a payment slip"**, not his explicit words.
- A declared bill leaves the chase list but is **not a document**: it stays findable as missing its primary document.

## Decisions settled here
- **Activity:** `bills.correct` (level 2 as `has_permission` reads it), the activity `save_bill()` asks for editing an existing bill. No new card. Gate the control on `can(perms, "bills.correct", ...)`.
- **Importers:** both reach the database through `save_bill()` (`import-bill.ts` / `import/actions.ts` via `save_bill` or `finalise_bill_card`; `scripts/lib/bills-load.mjs` calls `public.save_bill`). Key `no_invoice_reason` in `p_bill`. It is read **on create only**: an edit ignores the key entirely, so an ordinary edit can never change it (proved in the harness: an edit that omits it, and one that sends `lost`, both leave `history` alone). Changing a reason later goes through `declare_no_invoice` / `undo_no_invoice`.
- **Slip later removed:** the declaration stands. It records what was true when declared, with who and when; nothing blocks removing a slip, and the audit columns are the safeguard. (Not enforced by a second trigger on attachments, to avoid touching the 0574 trigger.)
- **Invoice turns up:** never blocked. Attaching a `bill` file works as always; the bill then simply is not awaiting. The reason stays as history; the app half may offer to clear it with `undo_no_invoice`.

## Finding such bills (no new view)
```sql
select b.* from bills b
where b.voided_at is null
  and not exists (select 1 from attachments a where a.owner_type = 'bill' and a.owner_id = b.id and a.purpose = 'bill');
-- add: and b.no_invoice_reason = 'history'  (or any reason, or is not null / is null) to split them
```

## Specification for the app half
- Create with a reason: `save_bill({... "no_invoice_reason": "history"}, lines)`. Only `history` can succeed at creation (no slip can exist yet). Absent or blank = none.
- `declare_no_invoice(p_bill uuid, p_reason text, p_note text default null) returns void`; `undo_no_invoice(p_bill uuid) returns void`. Both ask `bills.correct`, same shelter only.
- Errors: `bill.correct_not_allowed` (42501), `bill.no_invoice_reason_unknown`, `bill.not_found`, `bill.voided`, `bill.no_invoice_needs_slip`.
- `records_awaiting_document` and `_counts` exclude any bill with a reason.
