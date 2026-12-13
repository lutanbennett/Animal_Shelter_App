# Planner handover — edition `795`, 2026-12-13

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `794`.** The epic rule and the bring-forward exception are unchanged; read `793` and `792` for them.

---

## Where things stand

- **Release `0.57.0` is cut** (#2362, major, mails). Lutan did the release. **Production has every migration on `main`** (537 applied, 0 pending, read 2026-12-13 after the release), so the dev-only `0525`–`0532` warning in `794` is closed. The release handover still names `0.56.0`; the release manager writes its edition.
- **The one bill path (`#bdsln`): steps 1 to 8 are merged.** What is left, in order:
  - **t9 (Lutan's hands):** one by-hand pass on production. Re-enter the old vet costs, the take-home prescriptions and the few inpatient stays. It comes after the production bills load (`blimp.t29`).
  - **t11, step 9:** count what is left in the old tables on production, then drop them (migration). **It had no task until this edition**, so the story would have read as finished.
  - **t10:** photos on an old job bill, after t11.
- **The bills upload (`#blimp`):** next comes the description splitter (t27), then the UAT rehearsal (t28), then the production load of the 977 (t29). Lutan's review of the bill shape (t26) comes before any production load. **t34 (vet visits from receipts) waits on `#orgcl` t2**, his clinic pairing choice.
- **Closed today:** `#kmove` (move bill types between groups, any depth, expenses report subtotalled by group); `#2stnm` (the authenticator set-up window opens on `roles.is_admin`, and a stuck login is told who can open it). `#acreq` keeps t3 (Add person attaches an existing login).
- **`#drvid` production run, done by the planner:** 1,603 stored Drive ids. 1,025 resolve, **578 gone, all in the `drive_file_sizes` cache**, 0 could not ask. Every id the app displays or opens resolves. The cache follow-up is `drvid.t4`.
- **The plan's nine are done.** No worktree is set up. He started each batch himself and did not say "run the day".

## Streams covered (merged, planned, since `794`)

terser-advisory, signin-refusal, bill-vet (#2349–#2352); upload-mapping, bloodwork-no-visit, bill-expenses-lines (#2353–#2355); access-request-message, kind-move-schema, bill-import-lines (#2356–#2358); drive-id-check, admin-window-flag, kind-move-app (#2359–#2361).

**Twelve streams, every usage figure read. None is owed.** The counter restarts at **0**.

## Measured

**Floor (`tokens − messages`): 104.8k to 106.2k** across all twelve, as tight as it has ever been. Re-measure; do not carry forward.

**Twelve band readings** (all sonnet-5-5 / low as briefed; none compacted or rescoped):

| In band | Over | Under |
|---|---|---|
| terser 161 (143-170), bill-vet 291 (250-320), access-request 176 (150-195), drive-id-check 219 (175-225), admin-window-flag 219 (175-225), kind-move-app 267 (220-290) | signin-refusal 187 (146-175), upload-mapping 278 (185-250), bloodwork-no-visit 220 (143-170), kind-move-schema 255 (160-185), bill-import-lines 359 (250-320) | bill-expenses-lines 229 (250-320) |

**The proposal in `794` held where it was tried.** The two streams briefed on the proposed quick-win band of 175–225k both landed at 219. The two quick wins still briefed at the old 143–175k both ran over (187, 220). **Apply it to `plan-day`'s table:** quick win 175–225k. Bill-path steps were mixed: 291 and 359 against 250–320, but 229 under. **320–390k is still only a proposal.** A schema PR with a back-fill and a trigger (kind-move-schema, 255) needs the 230–285k row, not 160–185k.

## Filed today (backlog branch)

- **`#mpmnu`** (new): the header's menu-flag round trip. Measure it first: it is a stream's report, not re-measured.
- **`sdcrd.t3`**: two suppliers-card gaps and the wrong merch decision file. **`bdsln.t10`/`t11`**: above. **`blimp.t37`**: the property addresses in `scripts/bills-import-convert.mjs`, options (a) move to the `--places` file, recommended; (b) leave. **`drvid.t4`**: the cache.
- **Not filed, on purpose:** the leftover "Sfind" supplier rows on dev. Dev test data is disposable.

## Owed by the planner

- Republish the backlog page after this merges.
- `Animal_Shelter_admin-window-flag` is still on disk, held by its own dev server on port 3009. Clear it with `/clean-streams` once that server is stopped. `Animal_Shelter_cut-release-0-57-0` belongs to the release manager.
