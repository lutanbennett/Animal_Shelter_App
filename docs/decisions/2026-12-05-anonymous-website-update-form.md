# The anonymous update form, and the staff inbox behind it (#adupd, app half)

2026-12-05. The schema half is `0482` and `0483`, with its own file:
`2026-12-05-anonymous-website-update-inbox.md`.

## What Lutan asked for, and it is the requirement

> *"I want an anonymous form on the website. An adopter or fosterer can add updates to that form and
> then it passes into the system for a staff member to vet, attach to the animal and approve. A
> stretch might be to ask for their email address in the form and match it as it's saved. The system
> could even ... if the email doesn't match a contact it quarantines the update."*

And, earlier the same day:

> *"put a form on the adoption page, they provide all the updates, it's reviewed and attached to a
> resident by staff. That would also constitute the approval step for publishing. The form can be
> anonymous."*

All six of his numbered points are built, the stretch included. This file records only the choices
that were not forced, so nobody re-derives them.

## Where the form is, and why it is in three places rather than one

He said "on the adoption page", and it is. It is also on an individual animal's page, because the
three places are the three states an animal can be in and a visitor should find the form wherever
their animal is:

- `/adopt`, the list — the page he named.
- `/adopt/[id]`, an animal still looking for a home — which is where a **foster** carer's animal
  lives, and fosterers are explicitly in his spec.
- `/adopt/journey/[id]`, an animal that found a home — **this is the page an adopter actually lands
  on**, and `/adopt/[id]` returns not-found for an adopted animal, so without this one an adopter
  following a link to "their" animal would never see the form.

On the two per-animal pages the "which animal" box arrives filled in with that animal's name, and
the resident id travels in a hidden field. **Neither decides anything**: the name is the visitor's
to change, and the id is checked on the server to be a publicly visible resident of this shelter and
is stored only as a hint for the person vetting it. Staff choose the animal.

## Why the words and the photos are two requests

A Server Action's whole body is capped at `MAX_UPLOAD_BODY_BYTES` (16 MB) and refused by the
framework before the action's code runs. Three phone photos do not fit in one. So the action takes
the words and hands back the submission's id, and each photo is posted to `/adopt/update/photo` on
its own.

## What stands in for a sign-in on that photo route, and what it is worth

There is no account here by design, so the only thing the caller presents is the submission id the
action just handed them: a version-4 UUID that appears in no page, list, view or mail, and that
nothing but that one reply ever discloses. Guessing one is not feasible. It is still a bearer
credential, so it is bounded rather than trusted:

1. the submission must be younger than `WEBSITE_UPDATE_PHOTO_WINDOW_MS` (20 minutes);
2. it must still be waiting — nothing can be added to a submission staff have settled;
3. it must belong to the shelter whose site the request came to;
4. it must have room, and the caller must be inside the per-caller photo throttle.

Everything that id can do is add a photo to a row that is already waiting for a person to read, in a
Drive folder nothing publishes. **Reaching an animal's record needs the staff attach action and its
card.** An HMAC would be better, and was considered; there is no secret this app has in every
environment to sign with, and inventing one for this was more surface than the four bounds above.

## The approval step: one press, and the one place the database insists on two writes

His spec is that the review **is** the approval step and nothing second is built. For the words that
is one column, set in the same insert. For the photos it is not, and this is worth writing down
because the obvious reading of the code is wrong: `0346` removed approve-on-save for **every**
website photo, whoever files it, so `record_attachment()` can only ever leave `approved_at` null.
The same press therefore approves them in a second write, which asks `photos.approve` — the activity
the approval queue's own action asks.

So from the person's side it is one press, as he asked. From the database's side the two approvals
are still two card-governed writes, which is what `0346` exists to guarantee.

## Which cards each press needs, and why the button says so

Per his rule of 2026-10-27, a control is drawn only when the login's cards allow the action its own
server check asks. Attaching turns out to ask three different things, so the page asks all three:

| What | Activity | Where that is asked |
| --- | --- | --- |
| see the inbox | `resident.adoption_news` at read | the route entry, and the table's select policy |
| attach it to an animal | `resident.adoption_news` at edit | `saveAdoptionUpdate` asks the same |
| put the words on the website | `text.approve` | `text_approval_stamp()` (0346) |
| file a photo onto the animal | `photos.resident_publish` | `attachments_insert_folder_guard` (0152/0278) |
| make that photo live | `photos.approve` | `attachments_approval_stamp()` (0346) |

The fourth row is the one that surprised the build: **filing a resident photo outside Medical
publishes it**, so the database asks the publish activity for it. A login holding the news and
approval cards but not that one can still attach a **text-only** submission, so the gate is per
submission rather than per page: the Attach button is disabled with the reason when the submission
carries photos, instead of failing on the press. A login that can publish text but not approve
photos attaches it and the photos wait in `/photos/approve`, and the page says so.

## The stretch, and the one case he did not name

The email box is optional, because he said twice that the form may be anonymous. An email that
matches a live contact is matched on save; one that matches nothing sets `state = 'quarantined'`.

**No email at all is not a mismatch, so it is not quarantined.** It goes into the ordinary queue and
the inbox shows "no email given" on the row. A quarantine means *something is wrong* — an address
claiming to be a known adopter that is not — and firing it for every anonymous send would make the
signal mean nothing. **It is a one-line change if he wants the stricter reading, and it has been put
to him.**

A **failed** contact lookup also quarantines, rather than passing the sender through as unknown or
losing the news: "a person has to look at this" is exactly true when the match could not be made.

## What the form never tells the visitor

Whether the email they typed is one the shelter knows. A matched send, a quarantined send and a send
with no email are answered identically, so the form cannot be used to ask "is this person an adopter
here?". Only the visitor's own malformed field says what to fix.

A genuine database failure **is** reported plainly ("we could not take your news just now"), unlike
the shelter enquiry form, which answers its own failures as successes. The difference is that the
enquiry's answer could otherwise reveal whether an address is already known, and nothing about this
failure depends on what the visitor typed — so hiding it would only lose their news without telling
them.

## Abuse surface, since this accepts files with no account

Honeypot field; per-caller throttle on both the send and the photo route; the file's own bytes
checked against `WEBSITE_IMAGE_MIME_TYPES` by `checkFileSignature`, not its name or posted type; a
size cap; three photos per submission; and every file in one dated `Website updates/<yyyy-mm>` folder
of its own, deliberately not a corner of `Uploads/`, so an abusive batch is one folder a person can
look at and empty.

## How it was proved

`scripts/check-website-update-form.mjs` drives real headless Chrome against a dev server and makes
41 assertions. It presses the form as a visitor with no session cookie, presses the staff side as a
login holding exactly the cards under test, and reads the database and the public pages back. It
proves, among the rest, that an unapproved submission is **in no public view and on no public page**,
and that it is in both afterwards.

It is committed rather than scratch because it is the only thing that can answer "does this still
work" after the cards or the public views change. Two things about running it:

- It writes to the dev database and the dev Drive and leaves its rows there; it sets aside its own
  earlier fixtures so the inbox stays readable.
- Each simulated visitor sends its own `cf-connecting-ip`, which is what the throttle keys on and
  what Cloudflare sets in production. Without that, every caller on localhost shares one key and a
  second run inside the window would look like a broken form. Step 5 then sends one visitor over the
  limit on purpose and checks it is refused.

## What this does not touch

`disable_signup`, in any environment. `/adopter-update`, the signed-in portal, which stays live
beside the new path by his `#updct` ruling. And the adopter-account exception to the zero-exceptions
card rule (`2026-11-13-adopter-portal-card-exception.md`): an anonymous form holds no account and no
card, so it is not an exception to anything and does not widen that one. **It may make that exception
unnecessary, which would leave Admin as the only thing outside the card system — recorded here,
because that is Lutan's rule and his call, and it is not acted on.**

## The anonymous write is ROW-KEYED, not declared replay-safe

`/adopt`, `/adopt/[id]` and `/adopt/journey/[id]` are all on `WRAPPED_WRITE_PATHS`, which means the
Worker may replay a write made on them when the Pi does not answer in time. The public form's insert
therefore has to be guarded, and `runWriteAction()` cannot do it: `claim_write_request()` claims as
`auth.uid()` and is revoked from `anon`, so a visitor with no session has nothing to claim as.

The shape used is the one `0297` set for the desexing sign-up: **the browser's own request id for the
attempt is the submission row's primary key**, so a replay is a key conflict rather than a second
message in the queue. The action answers `23505` as success **with the same id**, so a photo that
follows a replayed send still lands on the one submission. The form keeps that id across a retry on
purpose, which makes a second press of Send the same conflict rather than a duplicate.

**The other declaration was considered and is not allowed here.**
`scripts/check-wrapped-write-paths.mjs` says in terms that `// write-requests: replay-safe` is for a
GoTrue call made before a session exists — *"It is not for an app-database write, which can always be
claimed by someone signed in, and it is not for a write whose replay is merely unlikely."* An
anonymous insert into `adoption_update_submissions` is exactly an app-database write, so it is
row-keyed or it is wrong.

**One thing worth saying about the photo route, since the id is now client-chosen.** Nothing is lost:
the id is still a `crypto.randomUUID()` the visitor already learns from the reply, and a third party
can no more guess a browser-generated v4 than a server-generated one. What a caller cannot do is pick
an id that belongs to somebody else's submission, because the row has to exist before a photo can
join it, and creating rows is what the throttle bounds.

**And a note on what found this: CI, not the gates.** `node scripts/gates.mjs` is four of this
repository's checks, not all of them; `wrapped-write-paths` and `hard-coded-security` are their own CI
jobs, and both were red on the first run of the PR with real findings. Running the gates clean is not
the same as being ready to merge.
