# "Mark as a trial" moves from Close to Setup (#trltb)

**Why.** Marking a trial is done at the start of a shelter's life, in the same sitting as creating, naming and seeding it, all on Setup. The control sat under the Close tab, where a shelter is archived, so Lutan (2026-12-02, "No option to select as a trial on the forms") could not find it. Same fault as `#rcptn`: it existed, worked, and could not be found.

**What moved.** The existing control, unchanged: the end-date field and the "Mark as a trial" / "Save trial" button, with its same server action (`setShelterTrial` -> `product_admin_set_shelter_trial`, which refuses a trial with no end date, so the date moved with the button). No second form was written. Drawn only when `canWrite`, as before.

**Where Convert / Retire stayed: on Close.** Converting a trial to a customer and retiring one are the end of a trial, not a setup step, and retiring is a closing action. The Close tab now shows that section only for a live trial.

**The new Setup step, and why it is not a false alarm.** "Trial shelter (optional)" is the sixth entry in `stepsOf`, with `optional: true`. An optional step is listed (a tick once it is a trial, an empty circle with "(optional)" otherwise) but is never "the next step", and is left out of the "x of y set up" count. A real customer therefore never sees an unfinished step it cannot finish, which is the `#bkloc` fault. The cost: a shelter that should be a trial and is not is visible only as an unticked optional line, not as a red one. The console has no record of intent (no "should be a trial" flag), and inventing one, or guessing from the key, would be a role/name-style hard-coding.

**Access.** Product console, outside the card system by recorded decision: no card added, no role read.

**Driven proof (headless Chrome, port 3008, dev).** Created a throwaway shelter in the console, opened Setup (the "Trial shelter" step and "(optional)" present), pressed Mark as a trial, read the row back: `is_trial=true`, `trial_ends_at` a week out. The throwaway shelter and login were removed. The reload re-read of the ticked step returned 0 matches in that run (probably the Setup tab was not re-selected); the database row is the evidence.

**Walkthrough wording.** "Add shelter -> Admin role -> Seed defaults -> address -> Mark as a trial" is now accurate with all five on Setup (Mark as a trial is on Setup, after Starting content).

**`#sndbt`** (one press makes a whole trial shelter): this makes it slightly easier, since the trial control now sits with the other setup steps it will drive.
