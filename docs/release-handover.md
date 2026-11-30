# Release handover — after 0.51.0

This outranks nothing. `docs/release-procedure.md` is the runbook and
`docs/releases/2026-11-30-0-51-0.md` is what actually happened; this is the delta
since the `0.50.0` edition, for whoever runs the next one.

## 1. SAY WHAT YOU ARE DOING. A SILENT RELEASE LOOKS LIKE A DEAD ONE

**This is the only thing that went wrong on `0.51.0`, and it nearly killed the release.**

Forty-odd sequential checks, a 4m21s CI wait and three Pi builds were run as single
foreground commands with nothing reported in between. Lutan asked four times whether
anything was happening, asked the planner to check (it reported *possibly frozen*, on
stale data), and **interrupted the test Worker deploy mid-build**. His words:
*"I'm going to give up and kill your session."*

The stop was clean — nothing had uploaded, test's Worker still answered `0.50.0`, and a
plain re-run was the whole remedy. **Ten seconds later it would have landed in the
upload.**

**So: post a line before every step that takes more than a minute**, naming the step and
what it is waiting for. He asked for exactly this mid-release (*"please post progress so
I know you are working"*), it cost nothing, and the rest of the release ran without a
single question about whether it was alive. The runbook says plenty about not idling and
nothing about saying so.

**Two specific waits to narrate, because they are the long ones:**

- **The production Worker build sits on `Building server function: default…` for about
  five minutes with no output**, then `Bundling the OpenNext server…` for several more.
  Total about fourteen minutes. **Not a hang.** Say so before it starts.
- **CI is about 4m30s** for the full run. `gh run watch <id> --compact --interval 20` is
  one foreground command that returns when it finishes, which beats polling.

**You can read Lutan's own deploy log while he runs it** — it is `tee`'d into
`.local/deploy-<version>.log` in the main checkout. **It is UTF-16** (PowerShell's `tee`),
so decode it: `tr -d '\0' < .local/deploy-0.51.0.log | tail -5`. That is how to tell a
slow step from a dead one without asking him.

## 2. THREE THINGS THE LAST EDITION LISTED AS OUTSTANDING ARE DONE

**Read this before you write any of them into a brief or a question. All three were
Lutan's, and he has done them.**

- **`check-deployed-hosts.mjs` is exit 0 on production, UAT *and* dev.** `0.50.0` shipped
  with it red on test and UAT as an accepted gap; the `/auth/callback` entries are in.
- **Dev's `site_url` no longer points at the live production platform** (`#dvsit`). It
  reads `https://cooperjaidee-test.lannacare.org`; UAT's reads `cooperjaidee-uat`.
- **`#cjpzn` is closed.** `purge-cache.mjs --env production` now purges **both** zones and
  **exits 0** — `CLOUDFLARE_ZONE_ID_COOPERJAIDEE` and a token that reaches it are both in
  place. **There is no manual purge step any more.** Tick it if you find it open.

## 3. WHAT IS STILL SETTLED, SO DO NOT CARRY IT FORWARD

- **A major release mails ONE person.** Measured again: list of three, two refused by the
  relay with `E_RECIPIENT_NOT_ALLOWED`. Say so plainly when the email question comes up.
- **The production mail is correct.** `[Production] …` from *CooperJaidee Production*,
  delivered 15:33:40Z. Third release running; stop re-proving it.
- **Production authenticates with the scoped API token from `.env.deploy.production`**, read
  from the deploy's own `deploy: wrangler auth:` line. So the `Authentication error
  [code: 10000]` mid-upload failure **cannot happen on production**. Do not offer
  `wrangler login`.
- **UAT restarts its own Pi service.** Fourth release running.
- **23 stripped env vars on all three Workers**, and **15 production secrets**. Both
  unchanged since `0.49.1`.

## 4. THE DNS BLACKOUT DID NOT HAPPEN, SO THE FIX IS STILL UNPROVEN

**No `DNS-RETRY` line in any of the three deploy logs.** #1923 widened the window to 4
retries over 65 s, sized for `0.50.0`'s 23-second episode. **That window has never fired in
the field.** Do not write it up as proven, and do not retire `#dnsgp`: the duration is still
unknown with 23 seconds as a floor, and two episodes gave two very different numbers.

## 5. A CUT THAT ADDS A NOTE NEEDS A BUILT BASE — AND THIS WILL KEEP HAPPENING

`0.51.0` added **two** notes of its own, so `--verify` against `origin/main` would have
failed two count assertions on a count that was correct. The runbook's recipe works: build
the base as `origin/main`'s `releases.ts` **plus exactly the notes you added**, pass
`--base`, and all 17 pass with `[14 vs 14]`.

**When a note is owed, and the judgement is not mechanical.** `check-deferred-notes.mjs`
listed **ten** candidates. Nine owed nothing because their step is still open. The two that
mattered:

- **The step was the production Worker deploy itself** (#1950). **A release performs that**,
  so it closes here and the note is owed here. Expect this shape often.
- **Half a step closes** (#1944). The mail half waited on a token; the *tiles moving off a
  page* went live at this deploy with no step pending. **Publish a note for the half that
  landed** and say in the cut's commit which half it covers.

## 6. THE TENANCY CATALOGUE WILL READ `1 stale` BEFORE AN APPLY THAT ADDS A TABLE

Under `--strict --tenant-role rls_definer`, production and UAT both read `17 allowed, 1
stale` naming `trial_sample_rows` as *no such API object* — exit 1. **It was the pending
`0452`, not a drop.** The tell: **dev, where the migration was already applied, read `18
allowed, 0 stale` on the same catalogue.** After the apply both read `18 allowed, 0 stale`.

**So compare against dev before treating a stale entry as a finding**, and say in the cut's
plan what you expect the delta to be, so the after-reading confirms a prediction instead of
being explained.

## 7. OUTSTANDING, AND ALL OF IT IS LUTAN'S

Not blockers, and not work the next release manager can do.

1. **`STATUS_READ_TOKEN` on the production Worker.** **Four PRs' visible effect waits on
   it** — the UPS alert mail, the Drive-mirror alerts, the platform/shelter mail split and
   the Pi feed proof. Each wrote its release note `n/a` for that reason, so nothing is
   over-promised, but it is the single highest-value value he could set.
2. **Thirteen of `0.51.0`'s 34 plans end `pending:`**, four of them Thai wording awaiting
   the weekly read (`#y1dqu`). The record tables all thirteen with where to look.
3. **Twenty-two release notes have never been read on a rendered `/releases` page** —
   `0.50.0`'s eight and `0.51.0`'s fourteen. **One reading closes both**, as Admin and as an
   ordinary login, since twelve of the fourteen are `admin: true`.
4. **The four new System status tiles have not been seen on production** by anyone.
5. **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN`** and the **Azure registration** behind the hidden
   Microsoft sign-in button.

## 8. For the planner, not for the next release

Owed, and **not** in any release — a release ships what is already on `main`: the runbook
line from section 1 (report progress; name the fourteen-minute production build and the
UTF-16 log read), and the `0.50.0` item that a stream changing a deployed host should not
leave a release gate red. **No trial shelter exists on production**, so the whole
trial-sandpit set is unexercised there.
