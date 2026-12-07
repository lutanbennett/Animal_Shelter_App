# Onboarding a new shelter, and letting one leave

For Lutan. Plain steps, in order. This document is written to work **with no
Claude session available**: every command is given in full, with the folder you
type it in.

**It is a partial runbook on purpose.** It covers the steps that will never be a
screen, and the screen that now exists. A product administrator opens the **Product
admin** console at `/platform` (its own page on the platform's front door, not inside
any shelter's Settings) and can **create a shelter, set its names, add and remove
its web addresses, give it an Admin role, create or link its first Admin login, set
its receipt letters and add its starting content**, as well as add and remove
product administrators. The shelter's own Admin connects its Google Drive and calendar
by pressing **Connect** in the app (Steps 4 and 5), and a closed shelter is removed on
the console's **Close** tab. **Still not a screen:** the group origins list.
Every **NOT YET POSSIBLE** note below is a gap that is still true. The screen's
pictures are listed in `scripts/manual-screenshots.mjs` (see "Screenshots"). **Every
press on that screen needs the two-step code (aal2); see "What has been rehearsed".**

**Rehearsed on 2026-11-20 (test database), by following it: Steps 1 and 6's
console half in about five minutes. Two things stopped a person finishing alone then:
Step 7 (the Who does what page failed on a shelter that has only its Admin role) and
"A shelter leaving" (the export refused). **Both were fixed on 2026-11-20 by PR #1764**;
Step 7 was re-checked that day (the page opens and offers Create a role), the export
was not re-run to the end (it needs the age key).**

## Who can do each step

Every step starts with one of these markers.

| Marker | Meaning |
|---|---|
| **[LUTAN ONLY]** | Only you can do it: a Cloudflare change, a repository secret, creating a Google account, the production Worker deploy (yours by standing instruction, 2026-10-02). A developer cannot finish these for you. |
| **[ADMIN SCREEN]** | Done in the app, signed in as the shelter's Admin, by pressing buttons. |
| **[TERMINAL]** | Typed into PowerShell on your computer, in the folder `C:\Development\Animal_Shelter_App` (the main checkout, on `main`). Anyone with the repository files and the environment files can do it. |

A note that says **NOT YET POSSIBLE** names the backlog item that will change it
and what the step becomes. Such a note is deleted when its item is done.

## Before you start

You need, on your computer:

- The repository at `C:\Development\Animal_Shelter_App`, on `main`, up to date.
  Open PowerShell and type:

```powershell
cd C:\Development\Animal_Shelter_App
git checkout main
git pull
node scripts/guarded-install.mjs
```

- The environment file for the place you are working: `.env.local` for **test**
  (the dev database), `.env.deploy.uat` for **uat**, `.env.deploy.production` for
  **production**. Every script below takes `--env test`, `--env uat` or
  `--env production`. **Without `--env` it means test.** Rehearse on test first.
- **A rehearsal never happens on production.** From 2026-11-28 (Lutan, #tstrm) a new
  shelter's deployment is tried out on **test** or **UAT**, each of which has its own
  product console since `0.50.0` (#pltst). Production gets only the real shelter. A
  shelter made there by mistake is **closed, never deleted** (the console's Close
  button; `docs/decisions/2026-11-20-shelter-state-schema.md`); closed shelters are
  hidden from the console list unless **Show closed** is ticked.
- In that file: `SUPABASE_ACCESS_TOKEN`, and for the Google steps
  `DRIVE_CREDENTIALS_KEY`. If `DRIVE_CREDENTIALS_KEY` is missing the Google
  scripts stop before storing anything. They do no harm.

**What every script does first:** it checks, and without `--apply` it only
*reports what it would do*. **Always run it once without `--apply`, read what it
says, then run it again with `--apply`.**

**The repository is public.** Never paste a real host, address, Google account,
key or project reference into this document or any file in the repository. Real
values go in your network notes on the Desktop. This document uses placeholders
in angle brackets, like `<the shelter's host>`.

## The order

1. Create the shelter's rows (shelter and host).
2. Make the host answer (one press, after part A for an own domain).
3. Create the shelter's Google account and its Drive folder and calendar.
4. Connect the Drive.
5. Connect the calendar.
6. Set the shelter's names, receipt series and lookup lists.
7. Set up the shelter's roles and cards.
8. Deploy (only when a release is due; a new shelter does not wait for it).
9. Check it.

A shelter leaving is a separate section at the end.

---

## Step 1. Create the shelter and its host  **[ADMIN SCREEN]** (product administrator)

![The Product admin console: each shelter with its names, checklist and web addresses, then Create a shelter and the product administrators](../public/manual/runbook-product-admin.png)

*What the console looks like. One real address in the first card is covered over in the picture.*

**What it is.** A shelter is one row in the `shelters` table (a short lower-case
`key` such as `<shelter-key>`, and a `name`). Its address is one or more rows in
`shelter_hosts`. Migration `0382` removed every sign-in's right to write either
table, on purpose; the screen writes through narrow database functions that check
you are a product administrator **and** have passed the two-step code.

1. Sign in as a product administrator (your own login, on the list). Open the
   console at `https://<the platform's front door>/platform`; on a development copy
   it is `/platform` on that copy's own address. It is **not** under Settings any
   more, and the old `/admin/product-admin` address does not exist. A login not on
   the list gets a page that does not exist; that is correct.
2. The page can be read without the two-step code, but no button that changes
   anything shows until you give it: follow the notice at the top and give the code.
3. Under **Create a shelter** (at the bottom of the page), fill **Short name** (the
   key: lower-case letters and digits with single hyphens, e.g. `happy-paws`; **it
   cannot be changed afterwards**) and **Shelter name**, then press **Create
   shelter**. Expected: a new card for the shelter, with a checklist: *Has a web
   address*, *Has an Admin role*, *Has an Admin login*, *Receipt numbers set up*,
   *Starting content added*. **Starting content is already ticked**: creating the
   shelter fills its default site pages, public-figure switches, bill kinds and
   frequencies (see Step 6). The first unticked line is marked **Next step** and
   carries its own control; **the checklist is the order to work in** (points 4 to 8
   below, in the same order).
4. **Names.** In the card, fill **Full name** and **Short name** (used on pages and
   PDFs, and in mail subjects) and press **Save names**. Do this before you open the
   shelter to anyone: with no names the app falls back to the original shelter's
   wording.
5. **Web address.** Type the host (for example `<the shelter's host>`) into **Web
   address** and press **Add address**; it then shows in the list. One host belongs
   to one shelter; to move one, **Remove** it from the first shelter first.
6. **Admin role.** Press **Give it an Admin role**. It gets no cards; Admin has full
   access by itself.
7. **Admin login.** Type the email address of the person who will be the shelter's
   Admin and click outside the box. If a login already has that address and no other
   shelter uses it, press **Link this login as its Admin**. If none has, the screen
   says *No login has that email address* and offers **Create a login for this
   shelter's Admin**: press it, and a login is made with a **temporary password shown
   once, in the green notice. Copy it then; it cannot be shown again.** Give it to
   that person privately, never in a file in the repository. Nobody is emailed. Only
   for a shelter's first Admin.
8. **Receipt numbers.** Fill **Receipt letters** (capitals; **they cannot be changed
   once set**, and no other shelter may use the same ones), **Name printed on
   receipts** and **Address, one line per row**, and press **Set receipt numbers**.
   One issuer block is written for both receipt countries, with no registration or
   statement lines (add those later if the shelter needs them). A shelter with no
   series cannot issue receipts.

**Facts that matter now:**

- The platform's front door (the apex) maps to *no* shelter; a host with no row is
  refused. A new host never falls through to another shelter.
- The shelter's key is used by every script below as `--shelter <key>`. Write it
  down.
- The checklist shows what is done and what is next, so you can stop and come back.
- The card's Drive and Calendar lines are done by the **shelter's own Admin**, who
  presses **Connect** in the shelter's Settings (Steps 4 and 5). No terminal.
- Leaving is **Close** first; removing a closed shelter is a separate press (see "A shelter leaving").

## Step 2. Make the host answer  **[ADMIN SCREEN]** (product administrator), plus **[LUTAN ONLY]** for an own domain's part A

A host answers only if Cloudflare is told to send it to the app. This step takes a
shelter's web address from "they own it" (or "they want one") to "it answers".
**Since `#nodep` (2026-11-29) that is one press on the console: no pull request and
no deploy.** Pressed on test 2026-11-29 (see "What has been rehearsed").

**Which kind of host is it?** Decide first, because an own domain has a part A.

| | The shelter's **own domain** (e.g. `<shelter>.org`) | A **`cooperjaidee.org` sub-host** (e.g. `<shelter-key>.cooperjaidee.org`) |
|---|---|---|
| Needs the shelter | Yes: their registrar login, and their agreement to change nameservers | No |
| A. Domain into your Cloudflare | **Yes, part A below** (can take minutes to days) | **Skip**: `cooperjaidee.org` is already in your account |
| B. **Attach now** on the console | Yes | Yes |
| Certificate | Automatic, made by Cloudflare at the press | Automatic, made by Cloudflare at the press |

**Which to offer first: the `cooperjaidee.org` sub-host** (#wbopn, 2026-12-01). It needs nothing from the
shelter, no part A and no waiting on nameservers, so the shelter has a working (locked) website the day it is
onboarded. An own domain is a support conversation, not a button: offer it afterwards and add it as a second
host for the same shelter, then make it the main address once it answers. To the app both are one row on the
shelter's Website tab; the difference is all outside the app.

**Why one host at a time.** A wildcard (every sub-host at once) is possible only
as a *zone route*, never as a *custom domain*, and the app is served as a custom
domain. (Answered in writing, 2026-11-17, backlog `#v0302`.) So **every host is
listed individually**, and this step is repeated for each host a shelter has
(including a `www.` form if it has one). It cannot be done once for all shelters.

**What you need before you start.** The host you will use, written exactly. The
shelter's key and the host already added in Step 1 (the console only records which
shelter a host belongs to; it does not make the host answer). For an own domain
also: who at the shelter holds the registrar login, and that they know you will ask
them to change the domain's nameservers (the website and any email on that domain
move with it, so say so first).

### A. Own domain only: bring the domain into your Cloudflare

1. In the Cloudflare dashboard, on the **same account that holds `cooperjaidee.org`**,
   choose *Add a domain* and enter the shelter's domain. Pick the **Free** plan.
2. Cloudflare scans for existing DNS records and lists them. **Compare that list with
   what the shelter actually uses** (ask them, or look at their current registrar's
   DNS page) and add anything missing. The ones that matter: any email records (MX,
   SPF, DKIM), `google-site-verification` TXT records, and any other host they use.
   A missed email record means the shelter's email stops on the day of the switch.
3. Cloudflare gives you **two nameservers** (names ending `.ns.cloudflare.com`).
   Send them to the shelter's registrar contact, or, if they give you the login,
   do it with them: in the registrar's domain settings, replace the existing
   nameservers with those two. Registrars differ; the setting is called
   *Nameservers* or *DNS servers*. **This is the shelter's account, not yours:
   never ask for or keep their password.**
4. **Wait.** The domain becomes *Active* in Cloudflare when the registrar's change
   has spread: minutes to a couple of days, depending on the old settings. Nobody
   can speed it up; it is the shelter's clock, not ours. Cloudflare emails when it is
   done; the dashboard shows *Active*. You may press B before then (see below).

### B. Both kinds: press **Attach now**  **[ADMIN SCREEN]**

1. On the console, open the shelter's **Settings**, then its **Website** tab. The
   host you added in Step 1 is listed with an **Attach now** button.
2. Press **Attach now**. The one press does two things: it attaches the host to this
   environment at Cloudflare **straight away** (Cloudflare makes the DNS record and
   the certificate itself), and it records the host so **every later deploy keeps
   it**. Expected: *"<host> is attached. Cloudflare is making its certificate…"*, and
   the host shows *(attached)*.
3. Within about a minute, press **Check it answers**. Expected: it answers.
4. Do the same for a `www.` form, if the shelter has one (add it in Step 1 first).

Nothing here waits for a deploy: the address answers now, and Step 8 is not a
condition of it. **Detach** takes it off at once, and later deploys leave it off.

**If Cloudflare refuses, nothing is attached and nothing is recorded,** and the
screen says Cloudflare's own reason:

| It says | Meaning | What to do |
|---|---|---|
| *This environment has no Cloudflare key for attaching addresses* | `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` are not set for this environment. | **[LUTAN ONLY]** create the token (Account → Workers Scripts → Edit only) and set both (`docs/decisions/2026-11-29-shelter-address-no-deploy.md`). |
| *the domain of <host> is not in our Cloudflare account* | Part A not done, or the host is misspelt. | Check the spelling; for an own domain, do part A. |
| *is not a usable web address* | A space, a double dot or similar. | Remove the host and add it again, spelt right. |
| *is already attached to another site* | The host is on another Worker (another environment, or something else). | Stop and look; do not detach someone else's to make room. |

**An own domain whose zone is not yet Active:** the console offers the press anyway
and lets Cloudflare decide. If Cloudflare accepts it, the host is recorded and starts
answering by itself once the nameservers move, with no further press; if it refuses,
it says so and nothing is kept. Either way no button waits on the shelter's
registrar.

**Expected:** `https://<the shelter's host>` answers with a valid certificate and
**shows the shelter's under-construction page** (see the next section: that is
correct, not a fault). It never shows another shelter's content. **If it does not
answer**, the usual causes are: the zone is not yet Active (A4), or the host was
mistyped in Step 1.

### The website is LOCKED when you finish, on purpose

**A new shelter's website is born locked** (`shelters.public_site` defaults to
`locked`): a visitor who is not signed in sees the under-construction page and
search engines are told to stay away. The three states are `open`, `locked` and `off`
(`off` is locked and more: nobody sees a website page, signed in or not).

**There are two locks, and the more closed of the two wins.** One is the shelter's
own setting. The other is the **deployment floor**, `PUBLIC_SITE` in
`wrangler.jsonc`, one value for the whole environment. A shelter can only ever be
*more* closed than the floor, never less. **Production's floor was `locked` (Lutan,
2026-11-05) and is `open` from 2026-11-25, on his instruction**, so on production each
shelter's own setting now decides. UAT stays `locked` and test stays `off`. The console says the three states in plain words:
**open to visitors** (`open`), **under construction** (`locked`; signed-in staff can still look) and
**switched off** (`off`). While a floor
is more closed than a shelter, setting that shelter to `open` changes nothing a visitor
can see, and the console says so in words on the shelter's Summary and Website tab.

**Proving the three states without a deploy.** Test's floor is `off`, so nothing can be proved there; use
`next dev` (floor unset, which means open) and `node scripts/prove-website-states.mjs --port <your port>`. It
onboards a throwaway shelter in the console, adds it an address, presses each state, and reads what a visitor
gets through the Worker's own host lookup; it removes everything it made
(`docs/decisions/2026-12-01-website-three-states-on-dev.md`).

### Lifting a floor: the order matters, and the order is the safety

**The trap.** Migration `0426` set Lanna's OWN value to `open`. It has been invisible only
because the floor was `locked`. **Lift the floor before Lanna's own value reads `locked` and
lannacareforanimals.org is public the moment the deploy lands.**

1. **Set Lanna's own website to `locked`** in the console (Website tab, **Lock the website**).
   **[Product administrator]** Invisible while the floor is closed, so it is safe first.
2. **Read it back**: reload the console, open Lanna's Website tab, and confirm it says locked.
   Do not trust the press; trust the reloaded screen. **[Product administrator]**
3. **Only then change the floor** in `wrangler.jsonc` and ship it: **the production Pi build first**
   (the deployer's step), then the production Worker deploy **[LUTAN ONLY]**. **No production Pi build
   carrying the change may start unless step 2 read `locked`**: `PUBLIC_SITE` reaches the Pi at its
   build (`write-env.mjs`), and the Pi serves every page, so the floor lifts there, not at the Worker
   deploy. *(Corrected 2026-11-26, #flrwh: this step used to guard only the Worker deploy, and in `0.49.2`
   the floor lifted at the Pi build. `docs/decisions/2026-11-26-website-lock-order.md`.)*
4. **Check from outside**: a signed-out request to lannacareforanimals.org still gets the
   construction page (the Worker remembers a host for 60 seconds, `worker/shelter.mjs:18`, so
   allow a minute), `/robots.txt` still refuses crawlers for that host, a newly created shelter
   is still locked (its column default), and a shelter switched to `open` in the console now
   serves its site.

Doing 3 before 1 publishes Lanna. A new shelter is born locked either way.

**How to change a shelter's own setting:** in the console, open the shelter, its
**Website** tab, and press **Open the website**, **Lock the website** or **Switch the
website off** (product administrator, after the two-step code; it calls
`product_admin_set_shelter_site`, migration `0436`). The tab also says when the
deployment floor is holding a shelter more closed than you set it. The same tab has a
**Check it answers** button beside each address, which says whether the host replies at
all, so "I added it and nothing happens" is visible before you go looking.

**Who can do what here.** Part A is **[LUTAN ONLY]**: it needs your Cloudflare
account and the shelter's registrar contact. B is a product administrator's press on
the console; no developer, pull request or deploy is involved.

## Step 3. The shelter's own Google account  **[LUTAN ONLY]**

Each shelter keeps its files and its calendar in **its own** Google account, not
yours and not another shelter's.

**With the Connect screen (Steps 4 and 5), point 1 is all that is needed:** the
screen makes the Drive folder and the calendar itself and asks for no id, client or
token. Points 2 to 6 are only for the terminal fallback at the end of Steps 4 and 5: **skip
them, and mint no token, unless a Connect button cannot be used.**

1. Create the Google account for the shelter (or use one the shelter already has).
   Creating an account is yours alone.
2. In that account's Google Drive, make a folder for the shelter's files. Open it;
   the folder's id is the last part of its address, after `/folders/`. Write it
   down as `<the shelter's Drive folder id>`.
3. In that account's Google Calendar, make (or choose) the calendar the app
   should use. In its settings, find **Integrate calendar → Calendar ID**. Write
   it down as `<the shelter's calendar id>`. **It must not be a calendar another
   shelter uses.**
4. In Google Cloud (signed in as that account), create an OAuth client of type
   **Desktop app**. Write down its client id and its client secret.
5. Mint a refresh token (type in `C:\Development\Animal_Shelter_App`):

```powershell
$env:GOOGLE_OAUTH_CLIENT_ID = "<the shelter's client id>"
$env:GOOGLE_OAUTH_CLIENT_SECRET = "<the shelter's client secret>"
node scripts/google-oauth-setup.mjs
```

   It prints a web address. Open it in your own browser while signed in to the
   shelter's Google account and approve. The script then prints a refresh token:
   this is the **Drive** token (Step 4).
6. Mint a **separate** token for the calendar, the same way with `--calendar`
   added (it asks only for calendar permission, and is kept apart so a calendar
   fault can never stop photo uploads):

```powershell
node scripts/google-oauth-setup.mjs --calendar
```

   This is the **calendar** token (Step 5). Do not use one for the other.

**Never put these values on the command line or in a file in the repository.**
The command line is saved in your PowerShell history. Set them as environment
variables as shown (they last only in that window), and **close the window when
you have finished**. Do not type a secret as `--something value`.

## Step 4. Connect the Drive  **[ADMIN SCREEN]** (the shelter's Admin)

**The path (since `#drvcl`, 2026-11-22; used on production by the shelter's Director,
who is not a developer, on 2026-12-05):**

1. Sign in as the shelter's Admin and open **Settings**. Beside *Photo storage
   (Google Drive)* press **Connect**.
2. Google asks which account: choose **the shelter's own Google account** (Step 3),
   and press **Allow**, leaving every box ticked.
3. Expected, back in Settings: *"Google Drive is connected. A folder for your shelter
   was made in that Drive."* There is no folder id to copy: the app makes the folder.

The screen asks only for access to files the app itself makes (`drive.file`), so it
normally shows **no** *"Google hasn't verified this app"* page. If Google does show
one, press **Advanced** and continue: expected for this app, recorded on `#cn7gk`,
not a fault. (That page was met on 2026-11-19 by the terminal route below, whose token
asks the full `drive` permission.) If the screen says *"Connecting is not switched on
for this system yet"*, the environment lacks `GOOGLE_CONNECT_CLIENT_ID` /
`GOOGLE_CONNECT_CLIENT_SECRET`.

### Fallback: the terminal  **[TERMINAL]** (secrets are **[LUTAN ONLY]** to produce)

**Not the normal route; skip it if Connect worked.** Use it only where the screen
cannot be used, for instance an environment where nobody can sign in as that shelter's
Admin. It stays for good. It needs Step 3's points 2, 4 and 5.

The script is `scripts/connect-shelter-drive.mjs`. It asks Google whether the
account really can open the folder, then writes the shelter's credentials
(encrypted) **and** its folder id **in one statement**: both are written, or
nothing is.

Set the three secrets for this window only, then run it **without** `--apply`:

```powershell
cd C:\Development\Animal_Shelter_App
$env:SHELTER_GOOGLE_CLIENT_ID = "<the shelter's client id>"
$env:SHELTER_GOOGLE_CLIENT_SECRET = "<the shelter's client secret>"
$env:SHELTER_GOOGLE_REFRESH_TOKEN = "<the shelter's refresh token>"
node scripts/connect-shelter-drive.mjs --shelter <shelter-key> --folder <the shelter's Drive folder id> --env test
```

Expected: `Google accepts it: acts as <the shelter's Google account>, folder "<name>".`
then `Would connect shelter "<shelter-key>" on test. Re-run with --apply.`
Check that the account and folder name are the ones you meant. If they are wrong,
**stop**; nothing has been stored.

Then run the same command with `--apply` added at the end. Expected:
`Connected "<shelter-key>": credentials written 1, folder written 1.`

**What it refuses, and what to do:**

| It says | Meaning | What to do |
|---|---|---|
| `Missing or malformed: …` | A value is empty or not the right shape. The names listed say which. | Re-set that environment variable. |
| `DRIVE_CREDENTIALS_KEY is not set for this environment` | The key that encrypts the secrets is missing from the environment file. | Add it to the environment's file. Nothing was stored. |
| `Google refused the refresh token` | Wrong client, expired or wrong token. | Mint a new token (Step 3). |
| `This Google account cannot open folder …` | The folder belongs to another account. | Share it or use the right account. |
| `That folder is in the trash` / `That id is a file, not a folder` | Wrong id. | Copy the id again. |
| `No shelter keyed "<key>" here` | The key does not exist in that environment (Step 1 not done). | Check the key. Nothing was stored. |

A harmless yellow *MODULE_TYPELESS_PACKAGE_JSON* warning prints first (Node
reparsing a file); ignore it. (Rehearsed 2026-11-20 with no secrets set: both this
script and Step 5's stop with *Missing or malformed: OAuth client id, OAuth client
secret, refresh token* and store nothing.)

Afterwards: **close the PowerShell window** so the secrets are gone. The app's
Drive status on the admin page then shows the shelter's own account.

**UNPROVEN — two shelters on two different Google accounts at once.** The step
above is proved on dev with tests and a live database run. What is **not** proved
is two shelters each uploading to its own, different Google account at the same
time; that needs a second Google account made by you. The proof is backlog
**`#cn7gk`**. When it is done, delete this paragraph.

## Step 5. Connect the calendar  **[ADMIN SCREEN]** (the shelter's Admin)

**The path:** in the shelter's **Settings**, beside *Vet-visit calendar (Google
Calendar)*, press **Connect**, choose the shelter's own Google account and press
**Allow**. Expected: *"Google Calendar is connected. The app made a new calendar in
that account for your vet visits…"*. The app makes the calendar, so there is no
calendar id to copy. Its permission is narrow and shows no "unverified app" page. The
calendar may be a different Google account from the Drive; each Connect is separate,
and one refused cannot disturb the other.

### Fallback: the terminal  **[TERMINAL]**

**Not the normal route; skip it if Connect worked.** Use it only where the screen
cannot be used, as in Step 4. It stays for good. It needs Step 3's points 3, 4 and 6.

The script is `scripts/connect-shelter-calendar.mjs`. The same three secrets, in
the same way (but the refresh token is the **calendar** one from Step 3), and optionally the account's address so an Admin can see which
account is connected:

```powershell
cd C:\Development\Animal_Shelter_App
$env:SHELTER_GOOGLE_CLIENT_ID = "<the shelter's client id>"
$env:SHELTER_GOOGLE_CLIENT_SECRET = "<the shelter's client secret>"
$env:SHELTER_GOOGLE_REFRESH_TOKEN = "<the shelter's refresh token>"
$env:SHELTER_GOOGLE_ACCOUNT_EMAIL = "<the shelter's Google account>"
node scripts/connect-shelter-calendar.mjs --shelter <shelter-key> --calendar <the shelter's calendar id> --env test
```

Expected: `Google accepts it: calendar "<name>" can be read.` then
`Would connect shelter … Re-run with --apply.` Run again with `--apply`; expected:
`Connected "<shelter-key>": credentials written 1.`

**Extra refusals beyond Step 4's:** it refuses to point a shelter at the
calendar the original shelter runs on (the one in the environment's
`GOOGLE_CALENDAR_ID`); and the database refuses a calendar another shelter
already uses (`Another shelter already uses that calendar; nothing was stored.`).
Use a calendar of the shelter's own.

Close the window afterwards.

## Step 6. The shelter's names, receipt series and lookup lists **[ADMIN SCREEN]**

![A new shelter's Settings page: the Drive-not-connected notice and the tiles, including Blood Test Types, Immunization Types, Procedure Types and Units](../public/manual/runbook-settings-lookups.png)

*A brand-new shelter's Settings page. The red Drive notice is correct until Step 4 is done.*

**What a newly created shelter already has (`0416`).** Creating it on the screen
fills, with neutral wording and no Lanna text: the eight public site pages (titles
set, **bodies empty**), the four public-figure switches (on), the 14 bill kinds and
the 10 frequencies. **You no longer add those by hand.**

**What is NOT filled, and nothing handles it:** `group_origins`,
`donation_channels`, `site_content`, and **cards** (never: Step 7 is yours). Blood
test types, immunisation types, procedure types and units are not filled either.

**Names (`0400`) and receipt series (`0395`) are set on the console, in Step 1
(points 4 and 8).** Nothing is typed against the database. If the names are empty
the app falls back to the original shelter's wording, so **do not open a new shelter
to its people until they are set.** After saving, the sign-in page's title shows the
shelter's name. **The header's small badge still reads "LCA" on every shelter** (it
is a fixed word in the app's text, not the shelter's short name); that is a known
gap, not a mistake in your steps.

**Lookup lists (`0403`).** Blood test types, immunisation types, procedure types and
units are **per shelter**; a new shelter starts with none. **[ADMIN SCREEN]** Signed
in as the shelter's Admin, open the **Admin** area and use these pages, reached by
clicking in from the Admin page (not by typing the address):

- **Blood test types**, **Immunization types**, **Procedure types**, **Units**
  each has an **Add** button and a list to edit.
  (Rehearsed 2026-11-20: the four tiles are on a new shelter's Settings page;
  the **Add** presses were not driven.)
- **Group origins** have **no screen yet**: **NOT YET POSSIBLE**; a developer adds
  them (checked 2026-11-20: Settings has no tile for them). (Bill kinds and frequencies are filled at creation and edited on their own
  pages.)

## Step 7. Roles and cards  **[ADMIN SCREEN]**

![Who does what on a brand-new shelter: only the Admin line and a Create a role button](../public/manual/runbook-who-does-what.png)

*A new shelter has only Admin, so the page offers Create a role.*

A role gets **no** permission until a card is given to it. There is no built-in
exception except Admin, who always has everything.

1. Sign in as the shelter's Admin.
2. Open **Settings → Who does what** (reach it by clicking, not by typing the
   address).
3. Make the roles the shelter wants and **give each role its cards**. A role with
   no cards can do nothing. Cards decide which pages a person sees and whether they
   can only read or also change.
4. Save. Then sign in as a test person in each role and check what they can see.

The screen lets you give and take away cards one at a time; do one, check it,
then the next.

**Fixed (PR #1764, checked 2026-11-20).** On a shelter whose only role is Admin the page now opens and offers **Create a role**, as in the picture above. This step can be finished by you alone.

## Step 8. Deploy  **[LUTAN ONLY]** for production

**A new shelter does not need this step to answer.** Its address was attached in
Step 2 and every deploy keeps it (the deploy re-asserts each attached host, and its
plan line *"attached hosts re-asserted as --domain"* names them). Deploy only when a
release is due anyway.

The Worker deploy to production is yours by standing instruction. Test and uat
deploys follow `docs/release-procedure.md`. Always plan before you do:

```powershell
cd C:\Development\Animal_Shelter_App
node scripts/deploy.mjs --env test --plan
```

Read the plan. If it is what you expect, run it without `--plan`. For production,
use `--env production` and **only** after a release has been cut as
`docs/release-procedure.md` describes. If the deploy refuses, read what it says; it
refuses to deploy a commit that is not a released `main`, and it refuses a
project that is not that environment's own.

## Step 9. Check it  **[ADMIN SCREEN]**

1. Open `https://<the shelter's host>`. Expected: **the under-construction page**,
   because a new shelter is born locked (Step 2, "The website is LOCKED"). That is
   a correct lock, not a broken site. Its sign-in page is the shelter's own
   (rehearsed: the page title is the shelter's full name).
2. Sign in as its Admin. Expected: the signed-in header shows the Admin's email and
   *Admin*. **The small badge on the left still reads "LCA"** (known gap, see Step
   6); the shelter's name is in the page title, not that badge.
3. Open the Settings page. Expected: the Drive and calendar statuses name the
   **shelter's own** Google account. Before Steps 4 and 5 it says *This shelter has
   not connected a Google Drive account yet* (rehearsed 2026-11-20).
4. Upload a test photo to a resident. Expected: it appears in the shelter's own
   Drive folder.
5. Sign in on another shelter's host. Expected: **nothing** of the new shelter is
   visible, and the reverse.
6. **As a product administrator** (someone on that list, not just a shelter
   Admin): open the console (`/platform`, Step 1). Expected: the new shelter is
   listed with its key, its names, its host and a fully ticked checklist (the
   receipt letters themselves are not shown once set). A login not on the list gets
   a page that does not exist; that is correct.

Anything you add while testing is real data in that shelter. Use a test shelter
on test, not a live one.

---

## Settings stored as repository secrets  **[LUTAN ONLY]**

A **repository secret** is a value GitHub keeps for the nightly checks. Only you
can add one: GitHub → the repository → **Settings → Secrets and variables →
Actions → New repository secret**. Type the name, paste the value into the
**Secret** box, press **Add secret**.

**The value must never go through a terminal command**: a command typed in
PowerShell is saved in its history and can be read later. Paste it into the
GitHub page only. Do not use `gh secret set` with the value on the line.

Onboarding a shelter does not usually need a new repository secret: the shelter's
Google secrets go to the database in Steps 4 and 5, not to GitHub. A new secret is
needed only when a new nightly check needs one; each such item names the secret
and what it must be able to do.

---

## A shelter leaving  **[TERMINAL]**

**The whole procedure for a shelter that leaves is now `docs/shelter-offboarding.md`** (#offbd, 2026-11-30): export,
hand over a readable copy (`--readable`), close, check the doors. This section stays as the detail of the export
command itself. Step 6 below could not work before 2026-11-30: `decrypt-backup.mjs` refused anything that was not a
database dump. It now opens both export files.

The script is `scripts/shelter-export.mjs`. It reads one shelter's rows, and only
that shelter's, and writes **one encrypted file**. It never writes anything
readable.

**What you need first:** the administrator's **public** key (`age1…`) as
`BACKUP_AGE_RECIPIENT` in the environment's file (or pass `--age-recipient`). The
**private** key (the `AGE-SECRET-KEY-1…` line) is on your encrypted USB drive and
in the Keychain; you need it only to open the file. If the public key is missing
the script stops: *exports are always encrypted*.

1. Make a folder **outside the repository** and outside OneDrive, for example
   `C:\Temp\<shelter-key>-export`. The script refuses a folder inside the repository.
2. Run it:

```powershell
cd C:\Development\Animal_Shelter_App
node scripts/shelter-export.mjs --shelter <shelter-key> --out C:\Temp\<shelter-key>-export --env production
```

   Expected: it names the environment and the shelter, says how many tables it will
   export, prints a count for each table that has rows, then
   `Wrote …\lannacare-production-shelter-<shelter-key>-<time>.sql.age (… KB, encrypted; no plaintext file exists).`
3. **What it refuses:**
   - `No shelter with key "<key>"` — wrong key or wrong `--env`.
   - `REFUSED: N row(s) carry no shelter_id` and a list of tables — some rows belong
     to nobody. Dropping them loses data; including them leaks. Have a developer
     give those rows their shelter (or delete them), then run it again.
   - `Not exporting; the registry does not cover every table` — a table was added
     that the export does not know about. Have a developer record it first. Do not
     force it.
   - `the table changed while it was being read; run it again` — somebody wrote to
     it during the export. Run it again.
4. **The proof (a dry run).** To check the export works without keeping anything:

```powershell
node scripts/shelter-export.mjs --shelter <shelter-key> --prove --env test
```

   It exports, loads the result into an empty throwaway database on your own
   computer, and prints `ok` or `FAIL` for: every row arrived; no other shelter's
   row did; every link between tables resolves. It ends `PROOF PASSED.` It needs
   PostgreSQL 17's server programs on your computer (set `PG_BIN` to their folder
   if it cannot find them) and **at least two shelters** in the source, or the
   second check proves nothing and says so. The throwaway database is deleted when
   it finishes. A failure prints `PROOF FAILED`; do not rely on that export.
5. **Not in the export:** the people's sign-in accounts. They are not part of it.
   The file is *data only*: it loads into a database that already has the
   structure from the migrations.
6. To open the file later, use `scripts/decrypt-backup.mjs` with the private key
   file (never as a command-line value):

```powershell
node scripts/decrypt-backup.mjs C:\Temp\<shelter-key>-export\<the file>.sql.age --identity C:\path\to\your-key.txt
```

   Delete the decrypted file when you are done.

**THE EXPORT REFUSED WHEN REHEARSED (2026-11-20); FIXED THE SAME DAY BY PR #1764, NOT RE-RUN TO THE END.** What follows is what it said then. On a test database with a
rehearsal shelter, it stopped with *Not exporting; the registry does not cover every
table* naming `product_admin_login_grants`, `product_admin_lookups` and
`product_admins` (tables added by the product-admin work, never recorded in the
export's registry). That is the refusal in item 3 above, and it needs a developer to
record those three tables; do not force it. (The shelter's own `--bogus` flags are
also refused by name, which is correct.) Until then the shelter-leaving export
cannot be done by you alone. The encrypted-file step itself was not reached, and the
public key was not available on the rehearsal machine, so item 2 stopped first with
*Exports are always encrypted, and no age recipient given*.

**Removing a closed shelter** is a product administrator's press: the console's
**Close** tab, **Count** then **Remove** (`0488`,
`docs/decisions/2026-12-05-remove-shelter-press.md`). It refuses `lanna`, an open
shelter, and a shelter with real history, naming why. So a shelter that has been used
usually stays, closed. `scripts/remove-shelter.mjs` is the terminal fallback. Name
test shelters so nobody mistakes them for real ones.

---

## Screenshots

**There are no pictures in this document, on purpose**: a pasted picture of a
screen goes out of date. The pictures are declared in `scripts/manual-screenshots.mjs`,
the script that re-captures the user manual's images from a running copy of the
app, and are produced by its next full re-run, which is done once when a batch of
features is finished, not per change:

- `runbook-product-admin`: the console at `/platform` (Step 1), captured signed in
  as someone on the product-administrator list. On a development copy a sign-in
  can be given the two-step code (`node scripts/dev-signin.mjs <role> --shelter
  <key> --aal2`), so the buttons can be photographed too.
- `runbook-settings-lookups`: a shelter's Settings page, with the Drive and
  calendar status and the lookup-list tiles (Steps 6 and 9).
- `runbook-who-does-what`: the roles and cards page (Step 7).

Where this document says "NOT YET POSSIBLE", trust that over any old picture.

## Keeping this document true

A runbook nobody updates is worse than none. When you change a script's flags,
or a step becomes a screen, change the matching step **in the same pull
request**, and delete any "NOT YET POSSIBLE" note whose backlog item you have
just closed. Any note that names an item (`#shmgt`, `#cn7gk`) stops being true
the day that item is done.

## What has been rehearsed

Rehearsal of **2026-11-20** on the test database, by following this document; the
full log is `docs/decisions/2026-11-20-onboarding-rehearsal.md`. (An earlier,
partial pass on 2026-11-19 could not press the console: it is superseded.)

- **Driven by pressing: Step 1 in full** (create, names, address, Admin role,
  create-a-login, receipts) on a rehearsal shelter; **Step 6's console half;
  Step 9 items 1 to 3 and 6**; Step 4 and Step 5 as far as their refusals.
- **Time: about five minutes** of clock for everything on the console (Steps 1
  and 6), measured from timestamps. The parts anyone can do are the console and the
  scripts; the parts only you can do are Step 2 (Cloudflare), Step 3 (the Google
  account and its tokens) and Step 8 (the production deploy). Those were not
  timed: a Google account and a Cloudflare change are your own time, not ours.
- **Stopped by a fault, not by a missing step: Step 7** (Who does what fails on a
  shelter with only its Admin role) **and the shelter-leaving export** (the
  registry misses three tables). Both are written in their steps above.
- **Step 2B pressed on test, 2026-11-29 (`#nodep`):** **Attach now** on a disposable
  `lannacare.org` sub-host; it answered within the minute, and a test deploy afterwards
  kept it with its Cloudflare id unchanged (`docs/decisions/2026-11-29-shelter-address-no-deploy.md`).
  Part A (an own domain's nameservers) was not rehearsed.
- **Not rehearsed, and who must do it:** Step 2A (an own domain into Cloudflare) and Step 8
  (production deploy) are yours; Step 3 and the secrets of Steps 4 and 5 need a
  Google account you create; Step 9 items 4 and 5 (a photo reaching the shelter's
  own Drive; nothing leaking between two hosts) need Steps 4 and 8 first; the
  temporary password sign-in of the created Admin was not pressed.
