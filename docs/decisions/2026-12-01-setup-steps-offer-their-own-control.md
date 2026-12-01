# The product-admin Setup list: each step offers its own control

**2026-12-01.** Reported by Lutan from the production console, going through a new shelter's
set-up: *"one step in the setup is receipt numbers setup but I see nowhere in the console to
actually do this"*.

## What was happening

`ProductAdminPanel`'s Setup tab lists five steps and drew a step's control only when that step
was **the first undone one** (`x.key === next`). The screenshot he sent, of `proof-b`:

```
→ Next step: Has a web address
✓ Has an Admin role
✓ Has an Admin login (flogn-second@example.invalid)
○ Receipt numbers set up
✓ Starting content added
```

So the shelter was waiting on its web address, and **the web-address step has no control on the
Setup tab at all** — the address is set on the Website tab. The list was therefore stuck: the only
step it would offer was the one it could not offer, and *Receipt numbers set up* could never be
reached from that screen. The receipts form existed and had been live since `0ed2c662f`
(2026-11-19, #rcpfm); nobody could get to it.

Two smaller things made it read worse. **Starting content added** was the one control *not* gated
on position, so the list showed a later step offering a button while the one above it offered
nothing — which looks like a missing screen rather than a sequence. And **receipts was the only
one of the four controls not checked against `canWrite`**, so a read-only product administrator
was offered a form the database then refuses, against `CLAUDE.md`'s rule that a control is drawn
only when the login may perform its action.

## What was decided

**A step's control appears when its own prerequisite is met, never because of its position in the
list.** Position is a presentation fact; a prerequisite is a real one, and only the second belongs
in the condition.

| Step | Prerequisite | Condition now |
|---|---|---|
| Has a web address | — (set on the Website tab) | no control; a line saying where to set it |
| Has an Admin role | none | `!done && canWrite` |
| Has an Admin login | **the Admin role exists** | `!done && canWrite && s.has_admin_role` |
| Receipt numbers set up | none | `!done && canWrite` |
| Starting content added | none | `!done && canWrite` (unchanged) |

The login step is the only one with a genuine prerequisite, and it is a real one rather than a
guess: `createShelterAdminLogin` calls `product_admin_link_shelter_admin_by_email`, which links
the new login to the shelter's Admin role. Asking for `has_admin_role` says that in the condition
instead of inferring it from list order.

**The arrow is untouched.** `→ Next step:` still marks the first undone step, because that is
genuinely useful guidance. What changed is that guidance no longer doubles as a lock.

## Why not simply put a web-address control on the Setup tab

Considered and rejected. The Website tab already owns addresses — adding, making one primary,
attaching it to the Worker — and a second place to type one is a second thing to keep in step, of
exactly the kind `scripts/lib/backup-folder.mjs`'s comment warns about. A pointer costs one line
and cannot drift: `stepHostHelp`, in `en.ts` and `th.ts`.

## The guard

`src/app/platform/setup-steps-offer-their-own-control.test.mjs`, in the shape of the existing
`*-follow-cards` tests: it reads the source and asserts each gate is present, so it cannot pass by
matching nothing. Proved against the fault rather than asserted — restoring the old
`x.key === next` condition on the receipts step alone turns 3 of its 5 tests red.

What it does **not** cover: whether the forms behave once drawn. The console needs a product-admin
login with two-step verification, which a worktree cannot get, so that is a manual check on the
deployed build and is written up as such in the test plan.
