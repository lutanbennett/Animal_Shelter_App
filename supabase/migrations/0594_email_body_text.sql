-- consumer: src/app/api/bills/email/route.ts, src/app/api/medical/email/route.ts, src/app/bills/page.tsx, src/app/medical/triage/page.tsx
-- #nodoc t54 (docs/decisions/2026-12-21-email-body-reading.md, option A): keep the plain-text body of an emailed message, capped
-- by the routes at about 20 KB, on the card it made and on the refusal row of a mail with no attachment. Nullable, written once by
-- the route, never read by anything that decides access. Existing rows keep null: the body of past mail was never stored.
-- Row access is unchanged: a column is covered by the table's existing policies.
alter table bills_inbox add column if not exists email_body text;
alter table medical_inbox add column if not exists email_body text;
alter table bills_email_refusals add column if not exists email_body text;
alter table medical_email_refusals add column if not exists email_body text;
