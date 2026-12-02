# Receipt settings get their own Receipts tab (#rcptn)

**Why a standing setting does not belong in an onboarding checklist.** The receipt letters, issuer name and
address are corrected for years. A checklist is read once, then drawn as finished ticks, and nobody goes back to
a finished list to change a setting. Twice the control was present and working and still not found.

**Home chosen: its own tab, "Receipts", beside Contact.** Contact holds the account holder (a person); receipts
carry a number series with a read-only rule and their own save, so folding them into that form would mix two
saves. A tab also shows a green tick or red cross of its own (`tabTone`, from `has_receipts`), so it is
visible whether or not setup is complete.

**Moved, not rebuilt.** The existing form (validation, read-only-once-set, correctable rule, prefill) is the same
code, lifted out of the Setup step into `receiptsForm` and drawn in the new tab. No new server action, no
migration, no aal2 gate changed. No card added (the product console is outside the card system); the form is
still drawn only when `canWrite`, as before.

**The setup step still works.** `stepReceipts` still ticks from `has_receipts`; the step now carries an "Open
receipt settings" button that switches to the Receipts tab.

**Proof** (headless Chrome via `driven-session.mjs`, dev, port 3025): on the shelter whose card read Ready with
Setup ticked, the Receipts tab was present with a green tick; the issuer name was changed, the page reloaded and
the new value read back, then restored. The series field was read-only. A shelter with every step green on
dev was only reachable while its website probe answered (the probe is live), so the tab is drawn
unconditionally rather than depending on checklist state.

Still open on `#rcptn`: Lutan opening the console and changing a receipt number.
