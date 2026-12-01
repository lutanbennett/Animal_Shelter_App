# The console can read a shelter's receipt series and issuer

**2026-12-01, `0460`, the schema half of `#rcptn`.**

## What this is for

Lutan, from the production console: *"I noticed one step in the setup is receipt numbers setup but I
see nowhere in the console to actually do this"*, and then, asked whether the form should be
available at all times, *"yes"* — with *"It should have a read only state for the starting number
after it's been set."*

PR #1978 fixed half of that: the Setup list was drawing a step's control only when that step was the
**first undone one**, so a shelter whose web address was unset could never reach the receipts form at
all. What #1978 left is `!x.done` on that one control, so the moment a series is set the form
vanishes and the **name and address printed on receipts cannot be corrected from anywhere in the
console**.

## Why the app half could not simply drop `!x.done`

This is the finding that decided the shape, and it is in the database rather than in the screen.

`product_admin_set_shelter_receipts` (`0419`) **refuses a series that differs from the stored one**,
and says why in its own comment:

> A series already issued under must not change: receipts carry its letters. Issuers may be corrected.

So the series is immutable **by design**, which also means a typo in it is uncorrectable — that is a
separate item (`#rcpsx`), not something this change can or should fix.

`setShelterReceipts()` sends series, name and address **together**, and the action rejects any of the
three being empty. So a form drawn over a shelter that already has receipts must send the **stored
series back unchanged**, or the save is refused. And the panel cannot do that, because
`product_admin_shelters()` returns `has_receipts` — a boolean — and nothing else about receipts.

**Dropping `!x.done` on its own would therefore have shipped a form that mostly refuses**, with an
editable series box standing over a live series. That is worse than the current state, and it is why
this read lands first as its own PR.

## What was chosen

Two output columns on `product_admin_shelters()`:

| column | why |
|---|---|
| `receipt_series text` | the stored letters, so the form can send them back unchanged and show them read-only |
| `receipt_issuers jsonb` | what is printed on receipts, keyed by country, so name and address can be prefilled |

**The whole `receipt_issuers` object rather than a flattened name and address**, because the stored
block is `{ name, addressLines, registrationLines, statementLines }` under each country key, and
flattening it here would bake today's two editable fields into the function signature. The UI half
reads what it needs. Nothing in it is sensitive beyond what is printed on the shelter's own receipts,
and the function is a definer function only a product administrator at aal2 can reach.

**A drop and recreate, not a `create or replace`.** A changed return type cannot be replaced in
place, which is the same reason `0451` dropped and recreated it. The function body is `0451`'s
**verbatim** — it was copied programmatically rather than retyped, because the body is fifty lines of
per-shelter request scoping and a silent transcription slip there would be expensive.

**Appending, not reordering.** `supabase.rpc()` returns rows keyed by column name, so existing
readers are unaffected by two columns at the end.

## What this deliberately does not do

- **It does not make the series editable**, and nothing here weakens `0419`'s refusal.
- **It does not touch `product_admin_set_shelter_receipts`.**
- **It adds no column to any table** — this is a read, on one function.
- **It changes no screen.** The app half is a separate PR, and until it lands nothing reads these two
  columns.

## What is not proved here

The console needs a product-admin login with two-step verification, which a worktree cannot get, so
**nobody has read these values on a rendered screen.** What is proved is that the function returns
them: read back from dev after applying, the signature ends
`… receipt_series text, receipt_issuers jsonb`.
