# A shelter's address answers from one console press, with no deploy (#nodep)

Written 2026-11-29. Branch `claude/shelter-address-no-deploy`.

## Step zero

`setShelterHostAttach` (`src/app/platform/actions.ts`) still only set `shelter_hosts.attach_to_worker` and called nothing at
Cloudflare; its comment said *"It changes NOTHING at Cloudflare now"* (wrapped across two lines, so a one-line `grep` for the
phrase finds nothing). `git log -S "workers/domains"` showed only the trial and backlog commits. The gap was open, so this was built.

## What one press now does

**Attach now** (console → shelter → Settings → Website):

1. Checks the host is recorded for that shelter (reads `product_admin_shelters`).
2. `PUT /accounts/{CLOUDFLARE_ACCOUNT_ID}/workers/domains` `{ hostname, service }`, where `service` is this environment's Worker,
   chosen from the database the build talks to (`getAppEnv()`: dev → `lanna-animal-care-test`, uat → `-uat`, production →
   `lanna-animal-care`), the same pairing `deploy.mjs --env` uses when it reads the flags. **On a refusal nothing is recorded** and
   the screen shows Cloudflare's own message inside a sentence saying what it means.
3. Sets `attach_to_worker` (`product_admin_set_host_attach`, 0447). **If that fails**, the domain is detached again (unless it was
   already attached before the press, in which case it is left as it was) and the screen says so; if the undo fails too, the screen
   says the address answers now but the next deploy will remove it, and to press again.

**Detach** clears the flag first (so no deploy re-attaches it), then detaches at Cloudflare; a Cloudflare refusal there is said in
words, with the consequence (it keeps answering until the next deploy removes it). **Remove** (unmap) also detaches the live domain,
so an address with no shelter row is never left answering. Detach touches only a domain on **this** environment's Worker.

Order chosen: Cloudflare first, then the flag, because the Cloudflare call is the one that is refused for real reasons (no key,
wrong zone, bad host, taken host) and a refusal must leave nothing behind. A flag with no live domain would be a half-record that
the next deploy would quietly turn into an attach.

## Zone id: not needed, measured

Cloudflare **infers the zone from the hostname** when the account holds it, so the call sends no `zone_id`. That keeps the token
at Account → Workers Scripts → Edit alone, with no zone-read permission to look a zone id up.

## The four failure answers, measured 2026-11-29 with the test deploy token on disposable `*.lannacare.org` hosts

Raw API answers (HTTP status, Cloudflare error code, message), then deleted again:

| Case | Answer | Screen |
|---|---|---|
| same host, same Worker, again | 200, **same id** (idempotent) | attached |
| host already on another Worker | 409, `100116` *"Hostname '…' already in use by other custom domain…"* | `cfAttachedElsewhere` |
| a zone the account does not hold (`*.example.com`) | 400, `10082` *"Can't infer zone from route, please specify zone for …"* | `cfZoneNotHeld` |
| mistyped host (space, double dot) | 400, `10022` *"Could not understand route pattern …"* | `cfBadHost` |
| no token / account id | no call made | `cfNoToken` |
| DELETE an id | 204, empty body | detached |
| DELETE an unknown id | 404, `100114` *"Origin '…' not found."* | treated as already gone |

Also measured: a two-level host (`a.b.lannacare.org`) was **accepted** (200). Not refused in the app: a Workers custom domain gets
its own certificate from Cloudflare, so the "first level only" limit of the free universal certificate is not established to apply
here. **Not measured:** an attach on a zone the account holds but that is **not yet Active**.

## Deliverable 7: offer the press for a not-yet-Active zone, or refuse?

**Offered, and Cloudflare decides.** The app cannot read zone status with a Workers-only token, and asking for zone-read to refuse
early would widen the token for a check Cloudflare already makes. If Cloudflare accepts, the host is recorded and starts answering
by itself once the nameservers move, with no further press (the "Attached but not answering yet" line says so). If it refuses, the
answer is shown and nothing is kept. The shelter's registrar is the shelter's clock; no button waits on it.

## Proof on test (the deploy half)

Pressed with `playwright-core` at aal2 as a product administrator, on `next dev` (dev database) with the test deploy token supplied
to the process as `CLOUDFLARE_WORKERS_DOMAIN_TOKEN` for the run only, never written to a file. On the disposable
`nodep-proof.lannacare.org`, mapped to *Enquiry Proof Shelter*: **Attach now** → confirmation on screen, *(attached)* after reload,
`HEAD https://nodep-proof.lannacare.org/` → **200** about 20 s later; Cloudflare's list read
`nodep-proof.lannacare.org → lanna-animal-care-test id 6f6dc4d7efad55da6c48dbf4ada8dc77360e4b74`.

Then `node scripts/deploy.mjs --env test` (plan first) from this branch. Its plan line read `attached hosts re-asserted as --domain: nodep-proof.lannacare.org`; wrangler printed `nodep-proof.lannacare.org (custom domain)` among the triggers; exit 0. **Read back after the deploy: `nodep-proof.lannacare.org → lanna-animal-care-test id 6f6dc4d7efad55da6c48dbf4ada8dc77360e4b74` — the same id — and HEAD still 200.** Then **Detach** pressed: confirmation shown, *(attached)* gone after reload, and the host absent from Cloudflare's list. Then **Remove** pressed; nothing of the proof is left at Cloudflare.

## What is left, and whose

- **`CLOUDFLARE_WORKERS_DOMAIN_TOKEN` is set in no environment** (none of the three deploy files, nor `.env.local`). Until it is,
  every environment's press says *"no Cloudflare key"* and changes nothing. Creating it is a Cloudflare dashboard action, Lutan's:
  Account → Workers Scripts → Edit, on the one account; then the token and `CLOUDFLARE_ACCOUNT_ID` into each environment's file
  and `deploy.mjs --secrets`, and onto the Pi (the pages' server actions run there: `where: "both"`).
- The production press is therefore not proven, and the production deploy stays Lutan's.

## Found, not fixed (for the planner)

- On *Rehearsal shelter 2026-11-20*, which already has a primary address, **Add address** was refused with *"That address already
  belongs to a shelter"* for two hosts no shelter had; the same host then mapped at once on a shelter with no address. Looks like
  `shelter_hosts_one_primary` (0428) refusing a second address as a second primary, worded as a taken host. Not investigated further.
- The brief said the Drive Connect asks the full `drive` scope and so shows *"Google hasn't verified this app"*. The code asks
  `drive.file` (`src/lib/google/shelter-google-connect-decide.ts`); the 2026-11-19 warning came from the terminal route's full-`drive`
  token. The runbook says which is which.
