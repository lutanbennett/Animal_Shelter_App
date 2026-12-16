-- consumer: src/app/api/bills/email/route.ts, src/app/bills/page.tsx, src/app/management/suppliers/actions.ts, src/app/management/suppliers/page.tsx
--
-- #vmail t4: a supplier's recorded email domains are the fast lane for emailed bills (docs/decisions/2026-12-16-sender-domain-fast-lane.md).
--   suppliers.email_domains        domains the supplier sends from. Written under the existing suppliers policies (0537); no new policy.
--   bills_inbox.email_sender_check 'matched' (a signed domain equals a recorded one, supplier_id filled in), 'not_listed' (signed, no
--                                  supplier records it) or 'unverified' (nothing authenticated). Null: not an email, or filed before this.
--                                  Only decides which part of the inbox a card is drawn in. Grants nothing.
--   bills_inbox.email_auth_results what the receiving mail server reported, kept so a match can be explained.
-- Re-runnable. To undo, in a new file: drop the three columns.

alter table public.suppliers add column if not exists email_domains text[] not null default '{}';
alter table public.suppliers drop constraint if exists suppliers_email_domains_form;
alter table public.suppliers add constraint suppliers_email_domains_form check (
  cardinality(email_domains) <= 20
  and array_to_string(email_domains, ' ') ~ '^$|^[a-z0-9-]+(\.[a-z0-9-]+)+( [a-z0-9-]+(\.[a-z0-9-]+)+)*$'
);

alter table public.bills_inbox add column if not exists email_sender_check text;
alter table public.bills_inbox drop constraint if exists bills_inbox_email_sender_check_known;
alter table public.bills_inbox add constraint bills_inbox_email_sender_check_known check (email_sender_check in ('matched', 'not_listed', 'unverified'));
alter table public.bills_inbox add column if not exists email_auth_results text check (email_auth_results is null or length(email_auth_results) <= 2000);
