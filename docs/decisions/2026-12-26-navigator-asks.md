# The navigator asks "which of these?" and "either" widens it (#ainav t7)

Agreed by Lutan in the planner chat, 2026-12-26. No migration, no model.

**Step zero.** #2813 already showed up to three matches to choose from (`navigateRequest` returns `choose`), but nothing read the
NEXT typed sentence: an answer was treated as a brand-new request. The gap is only the answer turn.

**What was built.** `answerChoice(answer, options)` in `navigate.ts`, pure and client-safe. It reads the answer against the
options that were just offered and nothing else, so card filtering holds by construction (the offered options already came from
the login's own catalogue). Three results: one named (a label word, or first/second/third, 1/2/3, Thai equivalents) opens it;
"either", "both", "all", "doesn't matter" (and Thai) returns the union, shown together as separate links; anything else is `none`,
and the conversation handles the sentence as it always did. It never asks a second question. A model can later fill the same
turn by returning one of these three results (one door).

**Words shared by every option name none of them** ("receipt" in two labels does not pick either).

**His example.** Both entries exist: the donation receipts queue (`receipts.not_on_drive`) and the bills payment slips queue
(`bills.slips`). Both gained the words "receipt attachments", so that phrase now asks between them.

**Not done.** Turning a financial year into the queue's filter (#2815's note) is not touched.
