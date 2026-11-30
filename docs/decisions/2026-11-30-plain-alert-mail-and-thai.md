# The status alert mail says what it means and what to do, in English and then Thai (#mlpln)

Lutan, 2026-11-30: the alert mail was *"too technical and provide no information on what to do"*; make it readable for
non-technical staff, give a call to action, and *"add Thai to the email as a second section"*.

`#dalrt` (`2026-11-22-drive-alert-honesty.md`) is the precedent: the same fault in one alert, fixed by rewriting what the
person reads, not what the check does. Nothing here changes what any check measures or who is mailed.

## The shape: a required field beside every check

- **Meaning:** `admin.status.alertMail.checks.<check>.meaning` in `en.ts` and `th.ts`. `alerts.ts` reads it as
  `Record<HealthCheckKey, { meaning: string }>`, and `th.ts` is typed against `en.ts`.
- **Call to action:** `MAIL_ACTION: Record<HealthCheckKey, MailAction>` in `src/lib/status/alerts.ts`.
- **Not `Partial`, and no default string.** The old `SHELTER_ADVICE` was `Partial<Record<...>>` with two of twelve keys,
  and a check with no entry printed nothing at all. Measured on this branch: deleting `credentials` from `MAIL_ACTION`
  fails `tsc` (TS2741, *Property 'credentials' is missing*); deleting it from `en.ts` fails `tsc` in both `alerts.ts` and
  `th.ts`. A check added to `HealthReport` therefore does not compile until it has a meaning in both languages and an
  action. A default would make the type pass while saying nothing.
- The meaning is the words. The action is a choice from a fixed set, so it lives in code: putting an enum value in a
  dictionary would put it in front of the Thai reader as text to translate.

## The fixed set of calls to action (shelter audience)

| Action | Words (English) | Checks |
|---|---|---|
| `wait` | Nothing to do yet; the next check runs in **15** minutes; another message when it is working again; the people who run the system have been told | `database`, `origin` (faults that can clear by themselves) |
| `told` | Nothing to do; the people who run the system have been told; another message when it is working again | the other nine |
| `reconnectDrive` | An admin opens Settings, finds "Photo storage (Google Drive)" under "Connect your Google account", presses "Connect again"; if still not working, tell the people who run the system | `drive` |

**The 15-minute promise is honest** because the number is `ALERT_INTERVAL_MINUTES`, passed into the words rather than
typed into them, and because a recovery mail (*Working again*) is already sent on the first run that is not red. No mail
says "soon", "shortly" or "contact your administrator".

**Today only `drive` and the shelter half of `driveMirror` are mailed to a shelter** (`scope.ts`, `CHECK_SCOPE`). The
other ten go to the product administrators. Their shelter wording is written anyway, as the item asked, so a check whose
scope moves (`backup` is recorded there as *arguable*) already says something true.

## The product administrator's mail

- Gets the same **plain meaning** at the top of each line: he asked for readable mail, and he receives these ten.
- His **"What to do" is `ADVICE`, verbatim**: technical on purpose and his. The map is untouched in this change (no diff
  hunk falls inside it), and a render of all twelve was checked string for string: all six entries appear verbatim.
- The five checks with no `ADVICE` (`database`, `migrations`, `release`, `releaseMail`, `backup`) say plainly that no first
  step has been written yet. They are not given the shelter's "the people who run the system have been told", because to
  him that would be false: he is those people.

## The Thai half

- **Where the words live:** the two dictionaries. `alerts.ts` already imported `en.ts` directly, so it now imports `th.ts`
  too. It runs only inside the Next app (the route and the Worker's in-process call), never under `deploy.mjs`'s type
  stripping, so the `release-mail.ts` limit does not apply here. That answer is for this mail only.
- **Why both languages in one mail:** a mail goes to an address, not a session, so there is no reader's language to look up.
- **Who wrote it:** Claude drafted it, and no Thai speaker has read it yet. It is in `th.ts`, so the weekly Thai read
  (`docs/thai-read-routine.md`, `scripts/list-thai-added.mjs`) lists it as `new`. The test plan records it as
  `pending: Thai unreviewed`. That is the same standing as every other Thai string since the routine began.
- The **subject stays English**, and the **technical detail is shown once**, in the English section; the Thai section
  ends by saying so. The detail is the check's own English text.

## The three must-nots, and how each was kept

1. **`ADVICE` is unchanged.** Verbatim by render, and untouched in the diff.
2. **Redaction is unchanged.** Every `why` still goes through `redactSecrets`, now under a "Technical detail" label
   below the plain words. No plain line quotes a value; the meanings are fixed text per check, with no placeholders.
3. **No mail names a role.** The words name "an admin" (the reader, described as a person) and "the people who run the
   system". Nothing reads a role to decide what is printed; the only branch is the platform/shelter audience `#stspl`
   set up.

## Not done here

The other mails with the same fault (the clinic calendar notice, the dead-Drive-token mail, the trial notice, the
release mail, the supplier mail, the Shelter Friends mail) are named in `#mlpln` as the next scope and are not touched.
