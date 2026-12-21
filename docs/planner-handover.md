# Planner handover — edition `803`, 2026-12-21

> **Before quoting this, check its edition against origin/main:** `node scripts/check-handover-fresh.mjs`. A copy read before a pull is stale.

**A delta against `802`.** The epic rule, the bring-forward exception and the one-migration-per-batch rule are unchanged; read `802` back to `792` for them (`git show <commit>:docs/planner-handover.md`).

---

## Where things stand

- **Nothing is running.** The fifth plan of 2026-12-20/21 has finished; every planned stream either merged or stopped by its own step zero. The next `/plan-day` plans from scratch. `.plan-day.md` holds the finished plan.
- **Mode: he starts each batch.** The planner sets up the next batch when one merges and hands back the list; he says "start the streams" and the planner starts them with the dials set.
- **Held over for the next plan:** `pins-and-recents-schema` (`#ainav` t1, a migration), the origins screen (`#ostry` t2: it needs a NEW CARD, so it carries its own migration), and the logo-in-mail measurement (`#lgcch` t4: needs him to open two test mails).
- **The assistant runs on Cloudflare's free Workers AI on the test site** (interim, `#z04wr` t19-t22). Going live (t21) waits for the release: production keys, release note, `/privacy` line. The AI machine (t10) is parked on price; do not propose more model tests (his words: "going round in circles").

## Streams covered (merged, planned, since `802`): nineteen

- **Third plan, last batch:** regional-settings (#2591), shelter-health-graphs (#2593).
- **Fourth plan:** assistant-on-cloudflare (#2594, #2595, #2599), slip-sheet-by-payee (#2596), fold-deposits (#2597), slip-duplicates (#2598, #2603), translation-counts (#2600), time-zone-tidy (#2601), held-pages-on-bills (#2602), tax-and-currency (#2605), small-public-fixes (#2606), picture-check-speed (#2607).
- **Fifth plan:** tap-page-review (#2610), midnight-dates (#2611), email-body-reading (#2612), offline-banner (#2613), kennel-tag-names (#2615), date-and-check-fixes (#2617), uploader-name-dash (#2618).

Not counted: option A of `#nodoc` t54 (#2614, #2616), which he started himself from the email stream's session. Stopped with no PR, by their own step zero: view-labels (`#mulng` t3 was already done by `0512`) and the first uploader-name attempt (needed a migration the batch did not have). **The counter restarts at 0.**

## Measured (all `sonnet-5-5/low`, from the `stream-usage:` comments)

**Floor (`tokens − messages`): 110.2k to 112.7k**, most at 110.3 to 110.7.

**13 of 18 readings in band.** picture-check-speed is not a reading (`rescoped=yes`: the planner sent it a fault mid-flight).

- **Over:** fold-deposits 256.4 (180–230), slip-duplicates 269.9 (190–265).
- **Under:** offline-banner 157.5 (170–290: it could not reproduce the fault), uploader-name-dash 176.6 (190–265: the first attempt's findings were handed over), date-and-check-fixes 178.4 (180–230).
- No band row changed: two overs and three unders, each with its own reason, are not a pattern.

## Asked or offered, and not answered

- **Tap page, four keeps** (`#tapvw` t5): intake date, the "no longer with us" line, the R-code, the Thai name. All recommended keep.
- **Kennel tags** (`#qr3dp` t7): three names print under 6 mm on dev data (E30 4.15, E51 4.74, E60 5.63). Options 1 two lines (recommended), 2 narrower margins (fixes E60 only), 3 shorten. Re-measure on production names before acting.
- **Should the no-account adopter form take videos?** The stream recommends not now.
- **A planning-rule line**: a batch's migration that changes what signed-out visitors can run merges first. Offered, passed over: do not re-ask; the briefs already carry it.
- Still open from `802`: slips payee answers (`#slgap` t8, the Desktop spreadsheet), the two learned-names choices.

## Found, worth knowing

- **A migration reaches the shared dev database before its PR merges, and every PR's CI reads that database.** On 2026-12-21 `0592` let signed-out callers run a new function; both sibling PRs went red on `public-views` for an hour, because the allow-list lived in the unmerged PR. Fix: the migration's PR merges first; siblings sync after. Now in every migration brief.
- **Check "already done" before planning, not after.** view-labels' whole task had shipped in `0512` on 2026-12-10. Step zero caught it; the plan should have.
- **A brief that forbids a migration must say what to do if one is needed.** uploader-name-dash stopped correctly and was rebuilt in the next batch; the origins screen needed a card, which always brings a migration.
- **A session can start sessions.** He started option A from the email stream's session; it took the migration slot the planner had promised to uploader name. Check linked sessions before starting a migration stream.
- **Streams in a wait loop never read queued messages.** `stop_session` on a session you started delivers them. Newer briefs tell streams to wait on a tracked background command and end their turn.
- **midnight-dates edited `0593` after applying it to dev**, then re-recorded dev's checksum: the `#mdryr` pattern again.
- **The emailed body is now kept** (capped at 20,000 characters, shown folded on the Bills and Medical rows). Mail held while Drive is disconnected still loses it.

## Owed by the planner

- **Before the next app deploy, production and UAT need every migration from `0580` to `0595`.** Read `--status --env production` first; the runner applies every pending file.
- **`#mdryr` t5 before that release:** dev's copies of `0567`, `0571`, `0573`, `0574`, `0583`, `0586`, `0588`, and now `0593`, were edited after applying.
- **The test `SEND_EMAIL_HOOK_SECRET` was printed in the planner chat on 2026-12-20.** Production and UAT differ. Offered to walk him through rotating it on the dev project; not done.
- **Read-only production counts:** `#rsslo` t1, `#pubfm` t3, `#obvst` t3, `#nodoc` t48.
- **`advisories.yml` red every night since 2026-12-10** (`glob`, `minimatch`, `node-semver`); reachability not checked. `tenancy-shared-tables` red only for `clinic_id_map`, clears when production takes `0581`.
- **For a person:** one real mail to bills@ and medical@ to see the kept body; the offline banner on his own browser; uploader names with a real upload card.
- Worktrees: the fifth plan's folders clear with `/clean-streams` once their sessions are closed. Leave `visit-docs-loader`: its session is open. `cut-release-0-59-1` is the release manager's.
