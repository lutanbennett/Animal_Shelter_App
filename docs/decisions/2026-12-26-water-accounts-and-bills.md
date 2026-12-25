# Water accounts and the water bills, built and proven on dev (#bbase t40, #blimp t46 water half)

No name, account or meter number, or amount tied to a person is below: the repo is public. Counts only.

- **Step zero:** nothing in `origin/main` created water accounts or loaded water bills; `load-properties.mjs` makes PEA accounts only.
  No migration (`bill_accounts` already has premises, kind, supplier, reference, note).
- **Accounts:** `scripts/load-water-accounts.mjs` (new sibling, because `load-properties.mjs` stops when a property appears twice and Ed's House
  needs two). Five accounts from Lutan's private accounts file: three water companies = three supplier names (`<village> water supply`), the
  reference where the bill prints one, the label and meter number in the account's note. Idempotent (found by supplier + reference, or by
  supplier + property when there is no reference), dry run without `--apply`, one transaction with it.
- **Bills:** 77 water rows in the utility import, all placed, none left over: 23 on the first Ban Nong Ha account, 25 and 20 on Ed's House's two
  accounts, 6 on Happy Hill's, 2 on the Shelter's water account, and 1 (a handwritten pumping charge for the dogs, no water company) on the
  Shelter with no account. Loaded through the existing `load-bills.mjs`; the account is named in the file's account column, so no provisional
  meter account is made (0 created).
- **Placed by the reading on the bill, never by address.** The Ban Nong Ha bills carry three separate reading chains (three meters), and the
  chain is what fixes the account: one that climbs through the thousands, one that climbs through the hundreds, one that never moves from the
  same figure (minimum charge only). Bills with no reading were placed by the month's pattern (the largest of the month on the busiest meter,
  the 10 baht one on the motionless meter). Don Pao's water rows went to the Shelter, not by address but because the Water pump is an
  electricity-only account.
- **The 28 Feb 2025 bill of 20 THB covers two meters.** Loaded as ONE bill on Ed's House, on the second account, with its description saying it
  covers both meters. A split into two 10 THB bills would have been more exact but the loader makes one bill per row and the receipt is one
  receipt. Both accounts are Ed's House, so the property total is right either way.
- **Wrong months, corrected from the photos** (the photo match list marks three: "same meter reading; the bill has the wrong month"):
  two bills read as August 2024 belong to November 2024 by their reading chain (both set to 30 Nov 2024); the Ed's House bill read as 30 Aug 2026
  was paid on the 19th September, for August. The two blank-place rows of 18 Sep 2026 and the three of 16 Oct 2026 are re-labelled by the
  month the receipts name: August and September 2026 (the file said September and October). The blank-place rows got their place by the same
  chain. These are my readings of photos: **check the 800 THB bill of August 2025**, whose units (75) fit no meter's chain; it is on Ed's
  House's second account only because nothing else is left.
- **Doubles:** the planner's production dry run reports any water line already on production as a question (same day and amount, held, never
  loaded); the three unplaced Water lines there are placed with `place-electricity-bills.mjs --water` (new flag: the entry names the water
  account by reference). Dry-run before apply.
- **Proven on dev:** accounts apply 5 created, rerun 0; bills dry run 77 rows, 0 rejected, 0 already there, 0 questions, 75 readings; apply
  read back 76 lines on the five accounts with their readings, plus the 1 unaccounted line.
- **Not done here:** the production dry runs and applies (no `.env.deploy.production` in a worktree); attaching the Pending photos (t67).
