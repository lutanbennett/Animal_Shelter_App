# Every Lanna resident recorded as desexed, except Moo Ping (Lek) (#dsxal)

## The word it rests on

The Director, relayed by Lutan 2026-12-09: *"The only one not sterilised is little Moo Ping in the Main Zone, Main room"*.
Lutan, 2026-12-10, asked what "everyone else" meant: *"Everyone else means all residents except moo ping"*. Asked whether Lanna's
13 deceased residents (reading unknown) should be included: *"Yes, include them"*.

## Population, read off production 2026-12-10 (before the write)

`lanna`: Resident 4 yes / 281 unknown; Deceased 1 yes / 13 unknown; Adopted 1 yes. `trial-1`: 6 yes, 2 no (R-0465 Pepper and
R-0469 Sesame, Sample yard demo rows, not Lanna's). The job's own read agreed: 280 Resident + 13 Deceased blank = 293 to write once
R-0178 is excluded (281 Resident unknown minus R-0178).

## Which Moo Ping

Two residents are called Moo Ping: R-0178 Moo Ping (Lek) (little; Main Zone / Enclosure 1 Main Room) and R-0183 Moo Ping (big) (Main
Zone / Enclosure 2 Main Room Garden). "Little" and "Main room" both select R-0178. R-0183 was written as desexed yes.

## The job

`scripts/correct-resident.mjs --desex-all --shelter <key> --statuses <list> --except <codes> [--siblings-checked] [--apply --confirm <n>]`.
- Scoped by `shelters.key` resolved to the shelter id; every row is matched on `residents.shelter_id`, never on zone names.
- Writes only `is_desexed is null`; deliberate yes/no are listed and skipped. Statuses are an argument, not hard-coded.
- Lists every excluded row: exceptions, already-set rows, other statuses, and every other shelter's rows.
- Exceptions are by code. If another resident in the shelter shares an excepted resident's name, it refuses until
  `--siblings-checked` says the listed codes were meant (the two Moo Pings, built in).
- Dry run by default (whole change in `begin … rollback`, re-checks the blank count and that no excluded row is in the list, and
  asserts no column other than `is_desexed` changed). `--apply` needs `--confirm <row count>`.
- Receipt written first to the main checkout's gitignored `.local/`, file name `production-RESIDENT-DATA-desex-all-lanna-before-<date>.json`
  (a dry run writes a `-dryrun-` one). Never committed.
- **Deceased rows are read-only** (`enforce_deceased_lock`, 0026/0052; `is_desexed` is not an open column). When `Deceased` is in
  `--statuses` the transaction sets `app.deceased_lock_bypass` (transaction-local, the setting the death workflow itself uses), and
  the same transaction proves nothing but `is_desexed` changed. Lutan said to include them.

## What happened

Dry run: 293 rows (Deceased 13, Resident 280), all `lanna`, all null, R-0178 excluded, R-0183 included. Applied with
`--apply --confirm 293`. The read-back (the job re-run with no exception) shows exactly 1 blank left (a Resident), R-0178 absent from
the 298 set rows, R-0183 yes; `trial-1` still 6 yes / 2 no. Not written: R-0004, R-0060, R-0081, R-0452, R-0453 (already yes),
R-0002 Panda (Ed) (Adopted, already yes), `trial-1`'s 8, and R-0178.

## Note on the worktree

`.env.deploy.production` is not copied into worktrees; with Lutan's yes it was copied in for the run and deleted afterwards.
