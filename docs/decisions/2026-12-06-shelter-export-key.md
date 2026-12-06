# Whose key encrypts a shelter's own export (`#shkey`): keep it the platform's, and write the re-wrap down

**Decided here: option 2, keep as is. No column, no console field, no job change, no migration.** The migration slot is handed back.

## Lutan's question first: "Does it need to be encrypted at all?"

**Yes, and the file is already as safe as it can be made cheaply.** The job writes it to the Pi's encrypted USB partition
(`/mnt/lanna-mirror/_exports/<shelter key>-<time>/`), encrypted to the backup key. It is not emailed, not in Drive and not served
by the app. So the file is only ever at risk in two places: sitting on the drive, and in a person's hand on its way to the shelter.
The encryption is what covers the second one, and it costs nothing, so it stays. What is left to ask is *whose* key.

**What a shelter-held key would buy:** the platform could not read that one file, and handing it over would need no
decrypt-and-re-wrap.

**What it would cost:**
- **The platform already runs the database**, so it can already read this shelter's data. A shelter key narrows one file, not the
  exposure.
- **A lost key makes the file permanently unopenable.** A small shelter has no key custody and would be asked to run `age-keygen`
  from a terminal and keep the private half safe for years. A typo or a lost key is found weeks later, when someone needs the data.
- **The re-wrap is not a real cost today:** offboarding already decrypts the file with the backup key and hands over the
  readable copy (`docs/shelter-offboarding.md`, step 5). The shelter never receives an `.age` file at all, so the key it would hold
  has nothing to open.

**Recommendation: keep as is.** The shelter is handed the opened copy, so the only thing a shelter key would change is a file
nobody gives them.

## What was built

Nothing in code. `docs/shelter-offboarding.md` now says, as a written step, how a job-made export is decrypted and handed over
(step 5, "A file the console asked for"). **The migration number is free for another stream.**

## Deliverable 6, as the open question it was meant to be

If a shelter ever wants to hold its own key, the realistic route is not `age-keygen` on their side: a person on our side would make
the pair with them, hand the private half over in person, and store only the public half. **Question for Lutan, one line: is there
any shelter that has asked to hold its own key, or is "no" the settled answer until one does?** Nothing here builds a key generator
or puts a private key near the app.

## Found, not fixed

None.
