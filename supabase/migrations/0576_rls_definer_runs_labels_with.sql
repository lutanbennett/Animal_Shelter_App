-- consumer: src/app/management/translations (set_label_th / approve_label_th via the Save & approve actions)
-- #lblsh t4. set_label_th and approve_label_th (0509) are owned by rls_definer and call private.labels_with().
-- rls_definer holds no execute on it (nor usage on schema private), so every label save and approval was refused,
-- own shelter included. The narrowest grant: usage on the one schema and execute on the one function.
-- Owners are NOT changed (docs/decisions/2026-12-11-translation-queue-was-every-shelters.md): RLS keeps binding the writes.
grant usage on schema private to rls_definer;
revoke all on function private.labels_with(jsonb, text, text, text) from public, anon;
grant execute on function private.labels_with(jsonb, text, text, text) to rls_definer;
