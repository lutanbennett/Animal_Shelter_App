# Label saves were refused for everyone: rls_definer could not run private.labels_with

**2026-12-19, `#lblsh` t4, migration `0576`.** `set_label_th` and `approve_label_th` (0509) are owned by `rls_definer` and
call `private.labels_with()`. `rls_definer` held neither usage on schema `private` nor execute on the function, so both were
refused for every caller, own shelter included. Reproduced on dev (`label-writers-can-run --env test` reported FAULT, the
same as production on 2026-12-18); `propose_label_th` does not call it and was never affected.

**The fix is the narrowest grant:** `usage` on schema `private` and `execute` on that one function, to `rls_definer` only
(execute revoked from public/anon, so nothing else widens). No owner changed
(`2026-12-11-translation-queue-was-every-shelters.md`): RLS still binds the writes.

**Proved on dev** with `supabase/harness/lblsh_labels_harness.sql` (rolled back, login of shelter A with the translations
cards): own-shelter propose, approve and set return true and the row carries the text; a shelter-B row still returns
false / no proposal and carries nothing. The harness readback now filters by shelter, because `site_content` ids repeat
across shelters and the old readback could land on the other shelter's row. Check now prints "label saves can run".

Not done: `#lblsh` t2 (read leak in `label_translations()`), a separate migration. Production still needs `0576` applied (t5).
