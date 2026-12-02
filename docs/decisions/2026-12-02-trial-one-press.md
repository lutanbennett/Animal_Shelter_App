# One press makes a whole trial shelter (#sndbt)

Lutan, 2026-12-02: the press must ask for nothing (a field is something to mistype: `trail-1`).

- **What it does.** `product_admin_make_trial(content, skip)` (0468) calls `trial_make_sandpit()` (0453), which numbers
  `trial-<n>` itself counting archived shelters, then seeds the SAMPLE set and maps `trial-<n>.<domain>` marked to attach, all in one
  transaction. Numbering is not reimplemented. The console action `makeTrialShelter` then attaches the address at Cloudflare when
  `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set. Where it is not, the database flag stands and the next deploy attaches it, and the
  message says so. **Marked always; attached live only with the key.** The domain is copied from the newest existing trial address
  (as convert does); with none the shelter is made without one and says so.
- **DEFAULT versus SAMPLE.** DEFAULT (`seed_shelter_defaults`) is the system's starting reference content; SAMPLE is invented demo
  animals, contacts, visits and donations, recorded row by row in `trial_sample_rows` so a wipe removes exactly them.
- **Where the sample lives.** The data stays the one definition, `scripts/lib/trial-sample-content.mjs` (plain data; now also
  `sampleContent()`), imported by both the script and the server action. The PROCEDURE moved into SQL, `trial_seed_sample_core`,
  because the Worker cannot run the script's Management-API SQL. `scripts/trial-sample.mjs` now calls the same function, so there is one
  procedure and one data set. Dry-run on an empty sandpit and the press both record 51 rows. The core is owned by the migration
  role (not `rls_definer`) because `trial_sample_rows` has no policy and is written only by an RLS-bypassing owner.
- **Where the press sits.** The shelters list header, beside "Add a shelter": it makes a shelter, so it lives where shelters are made,
  not on a per-shelter Setup step (which is the other half of #2019: that moved a per-shelter control). It opens the new shelter on Setup.
  Product console: outside the card system, no card added, no role read; shown only to `canWrite`, as the action requires.
- **Wording.** The key help "cannot be changed afterwards" is corrected in both languages. (The role form's own key line is a
  different, true statement and is untouched.)
- **`#cvkey` interaction (for the planner).** The press relies on `trial_make_sandpit()` counting every `trial-<n>` key ever used.
  Renaming a converted shelter away from `trial-1` would free that number to be handed out again. Not built, not hardened.
- **Not done.** Retire still tells the operator to run the script for its replacement's sample. Production needs 0467 then 0468
  applied before this code deploys. Dev shelters trial-10 and trial-11 were left (archiving needs an interactive admin).
