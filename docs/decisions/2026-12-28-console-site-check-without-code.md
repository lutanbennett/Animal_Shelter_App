# The console checks a shelter's website without the authenticator code, and an unchecked one never reads "Still being set up"

**Date:** 2026-12-28 · **Branch:** `claude/console-ready` · **Asked for by Lutan 2026-12-28:** Lanna reads *"not yet fully setup"* in the
cooperjaidee.org console and *"it looks all setup"*. Shown the diagnosis, he answered *"Make the fix"*.

## What was wrong

Lanna's production record had every step done (address, Admin role, Admin login, receipt numbers, starting content), and its website answered.
The website step also needs a live check (`checkShelterHosts`, `docs/decisions/2026-11-27-console-website-truth.md`). That check asked for the
authenticator code, while the page it sits on may be read without it. Signed in without the code, the check was refused, nothing was said, and
**every** open shelter stayed at "Still being set up" with "Next step: Has a web address". Read from the code, not seen on his screen:
his Chrome was not signed in to the console when this was looked at.

## What changed

- `checkShelterHost` and `checkShelterHosts` ask for a product administrator and no longer for the code. They change nothing, and still
  fetch only addresses recorded for a shelter. **Every press that changes something keeps the code**, and so does the database behind it.
- A website with no answer yet is its own state. While the check runs the card says *Checking…*; if it cannot run, *Website not checked*,
  with *Not checked* beside the address. Neither is offered as the next step. The Setup tab is grey then, not red.
- Unchanged: a website that was checked and does not answer still keeps the shelter at "Still being set up", and an unchecked one is never ticked.
- A lost call no longer leaves the card at *Checking…* for ever.
