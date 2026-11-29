# Trial shelters (`#sndpt`), first half: the flag, the console and the request

**Date:** 2026-11-29 · **Stream:** `trial-shelters` · **Migration:** `0451_shelter_trial_flag.sql`

## His five answers (settled 2026-11-28, not to be put to him again)

1. **The ask:** *"create a sandpit that gives a shelter a limited time to try out the system… shelter representatives can request
   access to the sandpit via a form which will then allow product admin to set them up as a user in the sandpit"*.
2. **Where:** *"Yes let's do production"*.
3. **How many:** *"one per trial as we could have more than one shelter at any given time trialling"*.
4. **At the end:** *"keep a standard set of trial records… at the end of the trial… wipe our sample set, leave the added records and
   rename the sandpit into a live shelter"*.
5. **The design:** *"setup the trial 1 to trial 5 as shelters, we tag these as trials with a flag that I can remove… I need the
   ability to either wipe sample data (if the shelter is keeping the site) or wiping all non sample data (so I can reuse the
   sandpit)… The 7 day expiry should be a soft expiry which emails me"*.

## Two risks his design removed (do not bring them back)

- **(a) Nothing destructive runs on a schedule.** The seven-day job only sends a notice. Both wipes are pressed by him.
- **(b) No shelter is created or deleted per trial.** Five exist and are reused, so the archive-versus-delete question is closed by construction.

## Why two PRs, and where the line is

This is the largest open item. The wipes are the dangerous and proof-heavy part: each needs an export first, a dry run that names
every row, and a refusal of every shelter but the one named. Building them in the same PR as the flag would have meant either
rushing that proof or leaving five half-built pieces. **This PR is one complete half:**

- `0451`: `shelters.is_trial`, `trial_started_at`, `trial_ends_at`; `shelter_enquiries.wants_trial`;
  `product_admin_set_shelter_trial(shelter, on, ends_at)` (product administrator at aal2, the same gate as 0428's writes); and
  `product_admin_shelters()` returning the three new columns.
- The console: a **Trial** section on a shelter's Close tab (end date, defaulting to a week out; *Mark as a trial* / *Save end
  date*; *Stop the trial*, which asks first), and a *Trial · ends <date>* badge on the card and the settings header.
- The request path: **one tick box on the existing `/platform/enquire` form**, not a second form. The enquiry card shows *Wants a
  trial*, and the mail to the product owner says yes or no. Setting the visitor up is the console's existing presses
  (Admin role, create a login), on the trial shelter.

**The second half (its own stream):** the sample-row registry and the content that seeds it; the two wipes; the seven-day notice to
the product administrators (from `product_admin_people`, not `adminEmails()`), which must say when it did nothing.

## The flag decides nothing

No policy, function or page reads `is_trial` to grant or deny. It is shown on the console and will be read by the trial tooling.
Stopping a trial clears only the flag and keeps the dates as history, so **removing the flag leaves an ordinary live shelter with no
other change.** Every control sits inside the console's existing `canWrite` (product administrator at aal2), and the action asks
the same; the database function is the gate. The `hard-coded-security` check records both definers under the product-admin list
(`outsideTheCardSystem.productAdmin`), as every earlier product-admin function is.

## The end date is a calendar day

The console sends `YYYY-MM-DD` and the action stores it as 23:59:59 UTC that day. The notice in the second half reads
`trial_ends_at`; extending a trial is moving that date. Nothing expires by itself.

## Decided here, for the second half to inherit

- **Pool replenishment:** a converted sandpit leaves the pool. Replace it **at the same time** as it converts, as a new trial
  shelter with the next free `trial-N` address. That is a console create plus an **Attach now** press (`#nodep`) once
  `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` exists in that environment, and otherwise the console flag plus the next ordinary deploy.
- **Renaming on conversion:** change the display and short names only. **Leave `key` alone**, because it decides the Drive folder
  (`decideRootFolder`), and changing it would orphan every file the trial uploaded.

## What is left for Lutan, in order (production)

None of this is done by this stream. Production stays his.

1. The release that carries this PR applies `0451` to production and deploys (the production Worker deploy is his, 2026-10-02).
2. On production's console, create **trial-1 … trial-5** (Add shelter), then on each run Admin role, Seed defaults, and set the
   address `trial-N.<domain>`.
3. Make each address answer: **Attach now** on the console, once `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set on production (creating
   it is a Cloudflare dashboard action and his). Until then, the console's attach flag plus the next deploy.
4. On each, open the Close tab and press **Mark as a trial**. The date can stay as it is until a shelter is given the sandpit.
5. When an enquiry shows **Wants a trial**: pick a free sandpit, set the end date, and create the representative's login with the
   existing *create a login* press.

## Proof (dev, 2026-11-29)

Driven in headless Chrome on `next dev` with no shelter (`DEV_SHELTER_ID=""`, `PLATFORM_HOST=localhost`) as a product
administrator at aal2, on a throwaway `trial-proof` shelter (archived afterwards):
**Mark as a trial** set `is_trial=true`, `trial_started_at` = now, `trial_ends_at` = 2026-12-06 23:59:59Z, and the badge read
*Trial · ends 2026-12-06*. **Save end date** moved it to 2026-12-13 and left `trial_started_at` unchanged. **Stop the trial**
set `is_trial=false` and kept both dates. Each was read back from the database. The enquiry form, sent with the box ticked, stored
`wants_trial=true`, and the console card read *Wants a trial*. That row was then deleted.

The first press returned *Choose the day the trial ends* for every date: the regex had lost its backslashes when it was written.
The typecheck could not see it, and the drive caught it. It is fixed in the commit after the one that introduced it.
