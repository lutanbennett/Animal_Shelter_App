# Feature test plan — `nut-maxage-done`

## Header

| | |
|---|---|
| Feature | Close `#nutmx`: record that the `MAXAGE` move was run on the Pi and verified, and correct `docs/pi-hosting.md`, which still said the fix was outstanding |
| Backlog item | `docs/backlog.md` → `#nutmx` — *"`MAXAGE` moved to `upsd.conf` by a script; waiting for Lutan to run it and the journal to read clean"*. Ticked on this branch |
| Branch / worktree | `claude/nut-maxage-done` @ `C:\Development\Animal_Shelter_nut-maxage-done` |
| Dev server | not started — `n/a: documentation only. The change is two Markdown files; nothing in the app renders either` |
| PR | #TBD |
| Tested by / date | Claude Opus 5 / 2026-12-03 |
| Carries a migration? | no |
| Tested at SHA | this branch's tip; the Pi evidence was read live at 15:01–15:05 on 2026-12-03 |

## 1. Scope and risk

- [x] Change is described in one sentence, and it matches what the backlog item asked for — the
  item's *done when* was two things, a clean journal after a restart and the effective staleness
  value written down; the first happened on the Pi, this PR does the second and ticks the item
- [x] Files/areas touched listed — `docs/pi-hosting.md` (one paragraph), `docs/backlog.md` (one
  item ticked), `docs/test-plans/nut-maxage-done.md` (new). **No `src/`, no `worker/`, no
  `supabase/migrations/`, no shared libs, no scripts.** `scripts/pi/move-nut-maxage.sh` is
  deliberately **not** changed: it was written on 2026-12-02, it ran unmodified, and editing it now
  would mean the file in the repo is no longer the file that was run
- [x] Cards affected identified — `n/a: no card. Neither file is served by the app, so no card, no admin behaviour and no signed-out behaviour changes. The Pi's UPS configuration is not card-governed and is not reachable from the app`
- [x] Anything explicitly **out of scope** written down — **three things.** (1) **The value 25 is
  not revisited here.** The man page says `MAXAGE` defaults to 15 s and *"Most users should leave
  this at the default value"*, and nothing in the repo records why 25 was chosen; that was put to
  Lutan before he ran the script and he chose the recorded plan, so this PR records what happened
  rather than re-opening it. (2) **The 4 historic `invalid directive` lines stay in the journal** —
  they are the record of the fault and cannot be removed. (3) **`upsmon`'s own `DEADTIME` is
  untouched**, as `docs/pi-hosting.md` already says

## 2. Automated gates

- [x] `node scripts/worktree.mjs sync` — `origin/main` merged in cleanly
- [x] `node scripts/gates.mjs` ends with the four-gate line, every exit code `0` — run in this
  worktree, pasted exactly as printed:

```
=== gates: typecheck — npm run typecheck
=== gates: typecheck exited 0 after 75s
=== gates: lint — npm run lint
=== gates: lint exited 0 after 236s
=== gates: test — npm test
=== gates: test exited 0 after 52s
=== gates: build — npm run build
=== gates: build exited 0 after 187s
gates: typecheck=0 lint=0 test=0 build=0
```

- [ ] CI green on the PR — `n/a: not yet — the PR does not exist at this commit`

## 3. Schema and data — *skip if no migration*

`n/a: no migration. This PR touches no SQL, no table, no view and no function. The change it records happened in /etc/nut on the Pi, which is not a database.`

## 4. Functional checks

`n/a: documentation only — there is no happy path, no input, no empty state and no persistence in this PR. The thing that WAS exercised is the Pi, and its evidence is in section 6 and in the item itself rather than invented as UI checks here.`

### Role access matrix

`n/a: neither file is served by the app. No login can reach them and none is affected.`

- [x] Every login above tested — `n/a: no app surface, so there is nothing per card to test`
- [x] A login that should not have access is blocked server-side — `n/a: as above`

## 5. Cross-cutting

- [x] Nav entry correct — `n/a: no nav entry; these are not pages`
- [x] Manual updated — `n/a: the manual is for shelter staff. The Pi's UPS staleness setting is operator documentation and would be noise in it`
- [x] Translatable strings go through the translation path — `n/a: no user-facing string in this PR`
- [x] Mobile viewport (375px) — `n/a: no rendered surface`
- [x] Browser console clean — `n/a: no rendered surface`
- [x] Network clean — `n/a: no rendered surface`

## 6. Regression

- [x] The pages nearest the change still work — `n/a: no pages are near it; nothing imports or reads either file at runtime`
- [x] Any shared file touched checked from a second, unrelated page — `n/a: no shared file touched`
- [x] Nothing merged from `main` during `sync` was broken by this branch
- [x] **The machine itself was re-read after the change, not just the script's own output.** The
  script prints its own verdict, which is exactly the kind of evidence this checklist distrusts, so
  the same facts were read back over a separate ssh session afterwards: `invalid directive` lines
  since the 15:01:44 restart = **0**; all-time count still **4**, so none was added;
  `systemctl is-active nut-server nut-monitor` = `active active`; `nut-monitor` logged
  `User monitor@127.0.0.1 logged into UPS [ups]`; `upsc` reads `battery.charge: 100`. **And before
  the press:** the installed package is NUT `2.8.1-5+deb13u1` (`dpkg -l`), `MAXAGE` appears in
  `/usr/share/man/man5/upsd.conf.5.gz` and **zero times** in `upsmon.conf.5.gz`, and the script on
  the Pi was confirmed byte-for-byte identical to the repo's copy by `sha256sum` before it was run
  on a root-owned file

## 7. Documentation

- [x] Backlog item ticked in `docs/backlog.md` on this branch — `#nutmx`, with what was verified and
  how, including the caveat that was put to Lutan before he ran it
- [x] Non-obvious design choices added as a new file in `docs/decisions/` — `n/a: the choice was made and recorded on 2026-12-02 in docs/decisions/2026-12-02-nut-maxage-belongs-in-upsd-conf.md. This PR carries out that decision and records the result; a second file would restate it and the two would drift`
- [x] `README.md` still accurate — unchanged; it does not describe the Pi's UPS configuration
- [ ] **Release notes.** `n/a: no shelter user, Admin or product administrator can notice this. It changes no page, tile, setting or wording — the change is a line in /etc/nut on the Pi and a paragraph of operator documentation` — and `src/lib/releases.ts` is untouched by this PR, so a tick would have been false
- [x] Commit messages say why, not just what
- [x] **Claims in commit messages and decision files were measured, not reasoned** — every factual
  claim in this PR came from a command whose output is quoted: the version from `dpkg -l`, the
  directive's home from the installed man pages, the script's identity from `sha256sum` on both
  machines, and the result from `journalctl` and `systemctl` read after the restart. **The one
  claim deliberately NOT made:** that 25 seconds is the right value. Nobody measured that, so it is
  written down as a choice nobody has justified rather than as a conclusion

## 8. Pre-production gate

`n/a: nothing deploys. This PR adds no code to the Worker or the Pi, no migration, no secret and no env var — the Pi change it describes was made by hand on 2026-12-03 and is already live and verified. The next production release carries these files as inert documentation.`

## Defects found

| # | Severity | What | Status |
|---|---|---|---|
| 1 | low | **`docs/pi-hosting.md` asserted a state that had stopped being true** — it ended *"Until Lutan runs that script the effective value is still the default 15 s"*, which was correct when written and false from 15:01 on 2026-12-03 | fixed in this PR. The paragraph now states the effective value and what was verified, with the date |
| 2 | low | **The man page says most users should leave `MAXAGE` at its default, and no record anywhere says why 25 was chosen.** Moving the line made 25 take effect for the first time | accepted, with his decision. Raised with Lutan before he ran it; both files are backed up on the Pi as `*.bak-maxage`, so reverting is one copy |

## Left for manual verification

| # | What to check | Where |
|---|---|---|
| | | |

(Empty on purpose: the only thing a person had to do — running the script, which needs his password
— was done on 2026-12-03, and its result was then verified by command rather than by eye.)

## Sign-off

### Automated and scripted checks

- [x] Everything in this checklist that could be verified without human eyes was run, not assumed
- [x] Nothing is ticked that was not actually executed

Automated checks by: Claude Opus 5  Date: 2026-12-03

### Manual verification

- [x] The manual list above is empty, or every item in it was checked by a person

Manual verification by: n/a: the one human step, running the script on the Pi, was done by Lutan on 2026-12-03 and its result verified by command afterwards; nothing is left for a person to look at

### Result

- [x] Open defects are either fixed or explicitly accepted above
- [x] Checklist pasted into the PR
- [x] Handed to the production release manager — `n/a: nothing deploys. These files are inert documentation and carry no production step`

Result: pass
