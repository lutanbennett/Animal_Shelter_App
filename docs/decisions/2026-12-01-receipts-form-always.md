# The receipts form is always offered; the series is read-only once set (#rcptn)

**Lutan, 2026-12-01:** the receipts form should be available at all times, and *"it should have a read
only state for the starting number after it's been set."*

## What changed

- `src/app/platform/ProductAdminPanel.tsx`: the receipts control is gated on `canWrite` only (`!x.done`
  removed). `ShelterRow` carries `receipt_series` and `receipt_issuers` from `product_admin_shelters()`
  (`0460`, PR #1988).
- **Prefill comes from what is stored.** `storedReceipts()` reads the series, and the name and
  `addressLines` (joined by newlines) from the `TH` block, falling back to `US`; `setShelterReceipts`
  writes the same block under both. A draft now holds only the fields typed, so untouched fields keep
  showing the stored values rather than going blank.
- **Read-only, not disabled.** The series `<input>` is `readOnly` (plus `aria-readonly`) once a series
  is stored. The form submits from React state, not from the form's own fields, so `disabled` would not
  in fact drop the value here; `readOnly` was chosen anyway because it stays focusable and readable,
  and does not invite the reader to think the field is switched off for some other reason. **What makes
  the save safe is that the value sent is forced to the stored series** (`rd` spreads
  `{ series: stored.series }` last), so even a stale draft cannot send a different series. `0419`
  would refuse one anyway; that refusal is untouched.
- **Wording.** The existing note (*"The letters cannot be changed once set…"*) is read before a series
  exists, so beside a read-only box a line of its own was added, `receiptsSeriesFixed`, in English and
  Thai: the letters are already on issued receipts, so they stay; the name and address can still be
  corrected. No mention of support (there is none).
- The guard test asserts the control is not gated on `!x.done`, that the series box is read-only over a
  stored series, and that the save sends the shown (forced) series.

## Unproven

The rendered console was not seen: it needs a product-admin login with two-step, which a worktree
cannot get. The guard test and the gates are the evidence. Production has neither `0460` nor this
until a release ships (Lutan's).

Not touched: the other steps' controls, `product_admin_set_shelter_receipts`, and recovering a mistyped
series (`#rcpsx`).
