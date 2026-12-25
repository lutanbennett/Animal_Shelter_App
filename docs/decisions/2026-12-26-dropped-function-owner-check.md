# The tenancy check judges a function that is dropped and created again (#tndrp t1)

**2026-12-26.** `0634` dropped `record_intake()` and created it again, so it lost its `rls_definer` owner and `0638` had to give it back (`2026-12-25-record-intake-owner.md`). The pull request check passed it because `check-tenancy-migrations.mjs` leaves any function an earlier file created to the nightly run, as `create or replace` keeps the owner.

**The rule now.** If a file `drop function`s a function and creates it again, the function is treated as new and judged like any new one (rule 2): a security definer function the API can execute needs `alter function … owner to rls_definer` in the same file. `create or replace` of an existing function is still left alone, because it keeps the owner; justified by `0627`'s and the database's own behaviour. An invoker function, or one revoked from the API, is not judged.

**Cut-off 0635.** Applied files are never edited, so only files from `0635` are judged. A sweep of every file `0082`-`0634` with the cut-off off found 0634 and also `0608` (`label_translations_for`) and `0621` (`product_admin_clear_uat_refresh_history`), plus older ones (mostly `product_admin_*` and the permission functions). The nightly run reads the live owners, so whether those two are wrong is the nightly's answer, not this check's; reported on the PR.

**Wiring.** The check is already a blocking CI job (`tenancy-migrations`); no new job. The pre-commit hook has no tenancy check, so none was added. Tests: `scripts/check-tenancy-migrations.test.mjs` (pre-0638 shape fails, with the owner line passes).
