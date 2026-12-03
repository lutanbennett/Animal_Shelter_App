# A shelter's key can be renamed, and converting a trial asks for the real one (#cvkey)

**Shape chosen: (c), both.** `product_admin_set_shelter_key(shelter, key)` (0472) renames at any time, with a Key field on the shelter's tab; `product_admin_convert_trial(shelter, new_key default null)` renames in the SAME transaction as the conversion, so a bad or taken key stops the conversion. The console's convert press asks for the key first. (b) alone would leave the moment a sandpit becomes a customer unmarked; (a) alone would leave `trail-1`-style typos (#sndbt) with no mend.

**Which function bodies are live:** `trial_make_sandpit()` is 0469's (0453's is superseded); `product_admin_convert_trial()` was 0454's and is now 0472's (the one-argument form is dropped); `0466` was the precedent for renaming a key.

**Numbering.** 0469 took `max(trial-<n>)+1` over keys that exist. That is safe for archiving (the row stays) but not for renaming: renaming the highest `trial-N` away would hand `N` out again. Chosen: a sequence, `trial_sandpit_seq`, that only goes up, seeded from the highest number present; the maker also skips a number whose key exists by hand. Reuse is therefore never accepted. Proved in `supabase/harness/trial_retire.sql` (rename the highest trial key, make a sandpit, it is not that number).

**Guards.** Key must match `^[a-z0-9]+(-[a-z0-9]+)*$`, 40 characters at most, unused (23505), and `lanna` is neither renamable nor takeable (the one key code reads by value). aal2 and `is_product_admin()` re-checked in the function. Nothing else reads a key by value (0466).

**Not doing:** convert does not rename the *names* (`Sample Shelter n`): they are already editable in the same tab. Convert's 22023 errors (not a trial, no such shelter) now show the "key not allowed" text; accepted as the key is the only free input. Not touching `#sndbt` (the production `trail-1` typo was already corrected by 0466) or `#noscr`.

No new address results from a rename: addresses are rows keyed by `shelter_id`.
