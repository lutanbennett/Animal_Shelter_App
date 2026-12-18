-- consumer: src/lib/holding/email-holding.ts, src/lib/holding/drain-held.ts
--
-- #emhld t11. A held emailed bill must reach the Bills inbox exactly as if it had arrived live, so held_files keeps what arrival
-- established about the sender: the supplier matched by signed domain, the sender check, the auth results and the date the email was
-- sent. Same shapes as bills_inbox (0544, 0550). All nullable: a medical file or an in-app upload has none of it.
-- Re-runnable. TO UNDO, in a new file: drop the four columns.

alter table public.held_files add column if not exists supplier_id uuid references public.suppliers (id) on delete set null;
alter table public.held_files add column if not exists email_sender_check text;
alter table public.held_files drop constraint if exists held_files_email_sender_check_known;
alter table public.held_files add constraint held_files_email_sender_check_known check (email_sender_check is null or email_sender_check in ('matched', 'not_listed', 'unverified'));
alter table public.held_files add column if not exists email_auth_results text check (email_auth_results is null or length(email_auth_results) <= 2000);
alter table public.held_files add column if not exists email_received_at timestamptz;
