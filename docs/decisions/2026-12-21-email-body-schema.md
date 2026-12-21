# Email body text: the schema half (#nodoc t54, option A)

Lutan answered "A" on 2026-12-21 (`2026-12-21-email-body-reading.md`). This PR is the schema only, per the migrations rule; the routes and screens follow in `claude/email-body-reading`.

- `0594` adds a nullable `email_body text` to `bills_inbox`, `medical_inbox`, `bills_email_refusals` and `medical_email_refusals`. The refusal tables carry it so a body-only mail (no attachment) is not lost.
- No policy, grant or view changes: a column is covered by the table's existing row access. Existing rows stay null; past mail's body was never stored.
- Additive and re-runnable (`add column if not exists`); no down-migration needed, older code ignores the column.
