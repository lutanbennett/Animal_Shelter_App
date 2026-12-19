# #wrtst t2: judgement out of the money and medical actions, into tested src/lib

Behaviour is unchanged; the decisions are now unit-testable without a database.

**Scope, chosen by where a wrong answer is silent** (not by count):

| Action | Judgement moved | Where | Why it was chosen |
|---|---|---|---|
| `clinic-visits/new` | resident/clinic-or-on-site/date rules | `src/lib/clinics/visit-form.ts` `checkNewVisit` | a bad date books a vet visit on the wrong day |
| `clinic-visits/[id]/edit` | the same plus status list and the deceased "cost and notes only" path (0310) | `checkEditVisit`, `trimOrNull` | the cost-notes-only branch silently skips three rules |
| `blood-tests/new` | field order, ISO date, no future date | `src/lib/medical/blood-test-form.ts` | a medical record dated wrongly |
| `bills/list` void | reason needed, not a duplicate of itself, trimmed reason | `src/lib/bills/void-check.ts` | voiding is a money correction |
| `bills/list` lookalikes | the date window for an unknown day | `lookalikeWindow`, `addDays` | wrong window hides or invents a duplicate warning |

**Left deliberately:** `bills/actions.ts` (saveCard parses through `parseBahtAmount`, already in `src/lib/format`; the rest is RPC calls),
`bills/import/actions.ts` and `bills/save.ts` (already in `src/lib/bills/`; money logic is in SQL `save_bill`, t3's), residents actions (next pass).
Card checks (`can(...)`) are untouched and stay in the actions.

**Found, not fixed:** `isIsoDate` checks only the shape, so `2026-02-31` is accepted by a blood test (JS rolls it to 3 March). The test
`KNOWN GAP` records the current behaviour so a later fix changes it on purpose.
