-- consumer: src/lib/google/shelter-drive-tokens.ts, worker/product-admins.mjs
-- #almut t1 (Lutan, 2026-12-29: "can we remove lannacareforanimals@gmail.com from the alerts for now"): a switch per Admin,
-- "Gets system alerts by email", on unless turned off. It decides who is mailed and nothing else, so it is not a permission.
-- Two homes because there are two lists: a shelter's Admins are user_roles rows (so the switch is per shelter), and the product
-- administrators are public.product_admins (0411). No policy or grant changes: the app writes both with the service role after
-- its own Admin / product-administrator check. Re-runnable. TO UNDO: drop the two columns.

alter table public.user_roles add column if not exists gets_alert_mail boolean not null default true;
alter table public.product_admins add column if not exists gets_alert_mail boolean not null default true;
