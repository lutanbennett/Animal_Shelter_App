# Offboarding a shelter that leaves

For the person closing a shelter's account. Plain steps, in order. Each step says
**who** does it and **where**. Every command is given in full.

**The short version:** export their records, hand them over, close the shelter,
check it is shut. **Nothing is ever deleted.** Closing is reversible: one press
reopens the shelter exactly as it was.

Why each step is the way it is is in
`docs/decisions/2026-11-30-offboarding-a-shelter.md`. **Nothing in this runbook is
waiting on an answer any more:** Lutan settled the last two on 2026-12-01 — we never
delete a leaving shelter's data and we tell them so (step 3), and their web address is
kept for good and never given to another shelter (step 9). Opening a shelter is the
other half: `docs/shelter-onboarding-runbook.md`.

| Marker | Meaning |
|---|---|
| **[CONSOLE]** | A press in the Product admin console (`/platform` on the front door). Needs a product administrator with the two-step code. |
| **[TERMINAL]** | A command on the PC, in `C:\Development\Animal_Shelter_App` (on `main`). |
| **[THE SHELTER]** | Something only the departing shelter can do, in its own accounts. |
| **[LUTAN ONLY]** | A decision or a production step that is his. |

---

## What closing does and does not do (read once)

**Close this shelter** (Product admin → the shelter → **Close** tab) sets one value,
`shelters.archived_at`, and touches nothing else. Within about a minute:

- **Its website** answers *this shelter is closed*.
- **Its staff** can no longer reach any of its records. Their logins still exist but
  read nothing.
- **Every scheduled job** that mails, writes to Google or translates skips it. The
  retention clean-ups (old report photos, expired donor tax ids) still run for it, on
  purpose, so their promised retention is kept.

**It does NOT delete anything.** Animals, records, photos, backups, logins, the web
address and the history log all stay. That is what makes **Reopen** possible.

**Their photos and receipts are already theirs.** They are filed in the shelter's own
Google Drive, in the shelter's own Google account. Nothing needs copying for those.

---

## Weeks before the last day

### 1. Run the proof early  **[TERMINAL]**

The export **refuses** if any row belongs to no shelter, and that needs a developer to
fix. Find out now, not on the last day:

```powershell
node scripts/shelter-export.mjs --shelter <shelter-key> --prove --readable --env production
```

Expected, at the end: three `ok` lines and `PROOF PASSED.` A `REFUSED:` or
`PROOF FAILED` means stop and get a developer; do not carry on with the steps below.
(Needs PostgreSQL 17's programs on the PC; `docs/shelter-onboarding-runbook.md`,
"A shelter leaving", says how. Nothing is written to disk by `--prove`.)

### 2. Settle open shop orders  **[THE SHELTER]**

Once closed, the shop's supplier emails stop. An order paid but not yet sent to the
supplier is **not** sent while the shelter is closed. Ask the shelter to finish or
refund open orders first.

### 3. Tell the shelter what happens to their data  **[LUTAN ONLY]**

**ANSWERED BY LUTAN, 2026-12-01: we never delete a leaving shelter's data, and we say
so.** **The wording below is approved** — he read it in full on 2026-12-01 and answered
*"Wording is fine for the leaving shelter"*. Send it, in your own words if you prefer,
but keep all four parts:

> *"Your records are yours. We are sending you a full copy now: spreadsheets you can
> open, and a database file for whatever system you move to. Your photos and receipts
> are already in your own Google Drive. When we close your account we do not delete
> anything, so we can reopen it if you come back. One thing to know: the history log
> (who changed what, and when) cannot be deleted by design, so that history stays with
> us."*

**The last sentence is not optional and is not padding.** `audit_log` is protected by a
database trigger that refuses every update and delete (`0121_audit_log.sql`), so a
departing shelter's history stays with us whatever else we promise. Saying "we delete
everything on request" would be untrue unless that protection were removed, which is
exactly the protection that makes the log worth having. **Tell them before they ask.**

---

## On the last day

### 4. Export their records  **[TERMINAL]**

Make a folder **outside the repository and outside OneDrive**, for example
`C:\Temp\<shelter-key>-export`. Then:

```powershell
node scripts/shelter-export.mjs --shelter <shelter-key> --out C:\Temp\<shelter-key>-export --readable --env production
```

Expected: a count per table, then **two** `Wrote …` lines:

- `…-shelter-<key>-<time>.sql.age` — the **database copy**, for whatever system they
  move to.
- `…-shelter-<key>-<time>-readable.zip.age` — the **readable copy**: one spreadsheet
  (CSV) per kind of record, and a `README.txt` that lists every file and what was left
  out.

Both are encrypted. Nothing readable is on the disk yet.

### 5. Open them and hand them over  **[TERMINAL]**, then by hand

Decrypt both with the private key file (on the encrypted USB drive):

```powershell
node scripts/decrypt-backup.mjs C:\Temp\<shelter-key>-export\<the -readable.zip.age file> --identity E:\path\to\your-key.txt
```

```powershell
node scripts/decrypt-backup.mjs C:\Temp\<shelter-key>-export\<the .sql.age file> --identity E:\path\to\your-key.txt
```

Each writes the file next to it without the `.age` ending. Open the `.zip` once and
look at `README.txt` to check it names the right shelter.

**A file the console asked for** (Product admin → Close tab → *Ask for an export*) is made by the Pi job every ten
minutes and is encrypted to the **platform's backup key**, not a key the shelter holds (decided 2026-12-06,
`docs/decisions/2026-12-06-shelter-export-key.md`). It rests in `_exports/<shelter key>-<time>/` on the Pi's encrypted drive.
Whoever has the Pi copies that folder to the PC and decrypts it exactly as above (`decrypt-backup.mjs … --identity`), then hands
over the opened files. The shelter never needs a key of its own for this, and it never receives an `.age` file.

**Send both to the shelter's account holder** (Product admin → the shelter → the
account holder's email), by a private link that only that email can open, for example
a Google Drive folder shared with that one address. Then **delete the two decrypted
files and the folder** from the PC. The encrypted `.age` files may be kept.

**Not in the copy, on purpose** (the README says this too): the staff's sign-in
accounts, the stored Google connection secrets, and the installation-wide lists that
are the same for every shelter.

### 6. Close the shelter  **[CONSOLE]**

Product admin → find the shelter → **Close** tab → **Close this shelter** → confirm.
Expected: *"Closed. It takes up to a minute to take effect everywhere. Nothing was
deleted."*

### 7. Check every door is shut  **[CONSOLE]**, after a minute

- Open the shelter's web address in a private window. Expected: the *this shelter is
  closed* page, not their website.
- Ask one of their staff (or use a test login on that shelter) to open the app.
  Expected: no records at all.
- In Product admin, **Show closed** lists the shelter as **Closed**.

### 8. Their Google account  **[THE SHELTER]**, then **[CONSOLE]**

Ask the shelter to remove the app's access from their Google account: Google Account →
**Security** → **Third-party apps with account access** (or *Your connections to
third-party apps*) → the app → **Delete all connections**.

This is the cut they can check for themselves. Nothing is deleted from their Drive or
calendar. (Closing already stops every job that reads or writes it, so this is a
second lock, not the only one.)

**Then clear our own stored copy of the connection  [CONSOLE].** Product admin →
**Show closed** → on the shelter's card, **Clear their Google connection** → confirm. Expected:
*"Cleared. This app can no longer reach their Google account. Nothing in it was
touched."* (or *"There was no stored Google connection to clear"* if they never
connected one). It removes our Drive and Calendar tokens for that shelter and nothing
else: their folder, files and calendar stay where they are. The button is only there
on a closed shelter, and the database refuses an open one in words. If they come back,
their Admin presses **Connect** again (Reopen, below).

### 9. The web address  — nothing to do

**ANSWERED BY LUTAN, 2026-12-01: keep the address, and never give that name to another
shelter.** So there is no step here. The address goes on showing *this shelter is
closed*, every link anyone ever shared still lands somewhere that makes sense, and the
name stays theirs — which is also what lets Reopen bring them back on the address their
supporters already know.

**Why the other options were turned down, so this is not reopened cheaply:** releasing
a name and later giving it to a different shelter would mean a donation or animal link
the first shelter shared quietly opening a *second* shelter's site. That reads as one
shelter endorsing another, and whoever follows the link has no way to tell. Keeping the
name costs nothing.

If the shelter used **its own domain** and wants it back, they can point their domain
elsewhere themselves at any time; nothing on our side has to change for that.

### 10. Staff logins  — nothing to do

Leave them. A login whose only shelter is closed reads nothing, and leaving it means
Reopen brings the shelter back with its people. If one person asks to have their
account removed, that is a separate request: handle it for that person.

---

## If they come back: Reopen  **[CONSOLE]**

Product admin → **Show closed** → the shelter → **Close** tab → **Reopen**. Within about
a minute the website, the staff sign-in and the scheduled jobs come back exactly as
they were. If their Google connection was cleared or removed in step 8, their Admin presses
**Connect** on the Drive and calendar again.

---

## What is a press and what is still a command

| Step | Now | Why it is not a press |
|---|---|---|
| Close, Reopen | **Press** | — |
| Export and the readable copy | Command | It reads through the database's own management interface and, for the proof, starts a throwaway database on the PC. Neither can run inside the website. |
| Decrypt | Command | The private key must never be on the server. |
| Clear our stored Google connection | **Press** | — (built 2026-12-01, #sg4lz, migration 0457) |

---

## Rehearsed

**2026-11-30, on the test (dev) database**, with a throwaway shelter made for it
(`trial-offbd`): steps 1, 4, 5 (with a throwaway key), 6, 7 and Reopen. `PROOF PASSED`
with the readable copy checked; the readable zip opened with Windows' own unzip. Steps
2, 3, 8, 9 and 10 are people's steps and were not rehearsed. Detail: the decision file,
"Proof".
