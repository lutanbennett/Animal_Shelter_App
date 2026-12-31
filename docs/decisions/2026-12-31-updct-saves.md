# A retry after a failed filing records nothing twice (#updct t8, t9), 2026-12-31

**Blood test form.** Once the test is saved the form is never offered again. A report that fails to attach is retried on that test with a Retry button (the same staged upload), and picked files still upload to it. Before, the form stayed with Save, and a second press recorded a second test.

**Bills.** A staged bill is moved into the bills folder **before** its inbox card is made (`moveThenMakeCard`), and moved back if the move, the card or the attachment fails. A failed move therefore has no card to clean up. The other order needed a delete that could itself fail.

**Unchanged.** `/api/bills/new` still keeps a card whose photo did not store (#nodoc t39, Lutan 2026-12-19). That is a different path and a decision of his.

**Left as is.** If the server files the report but the answer is lost, Retry answers with the general "something went wrong" line; the report is already on the test and nothing is duplicated.
