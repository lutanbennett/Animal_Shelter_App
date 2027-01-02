-- consumer: none
-- #awdoc t1. Speeds up records_awaiting_document (Awaiting a document, the review hub's counts) without changing what it shows.
-- The view is security_invoker, so each "has a file" test reads attachments under its row rules. Those rules are checked
-- before the view's own owner_type test, because enum equality is not leakproof, so every attachment in the shelter was
-- run through vet_may_see_attachment() and friends once per branch (about 100 ms each on dev with ~220 attachments,
-- and growing with production's count). uuid equality IS leakproof, so an index led by owner_id lets Postgres find the
-- few files of each record first and run the row rules only on those. The partial index serves the bill branch's
-- hash anti join (owner_type 'bill', purpose 'bill'), which the planner keeps choosing over per-bill probes.
-- No rule changes: both are plain indexes. Re-runnable. To undo, drop both.

create index if not exists attachments_owner_id_idx on public.attachments (owner_id);

create index if not exists attachments_bill_file_idx on public.attachments (owner_id)
  where owner_type = 'bill' and purpose = 'bill';

analyze public.attachments;
