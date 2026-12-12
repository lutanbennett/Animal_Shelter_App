# The partner-friends mover is kept after it has already run

2026-12-12

`scripts/move-partner-friends.mjs` moved three Shelter Friends that sell the shelter nothing —
Solana Cryptocurrency, Cookie & Co and I Blue Paw — out of `suppliers` and onto Partner contacts
(`#frpar`). It was applied to production and to UAT on 2026-12-12 and read back, and Lutan has
confirmed the outcome: the three are Partner contacts now, and no Shelter Friend points at a
supplier.

So its one job is done. This file records why the script is committed anyway, because the obvious
reading — a one-off fix that has run is finished, delete it — is the wrong one here, and the next
session to meet an untracked script will face the same question.

## Why it is kept

**The refusal rule is the reusable part, and it cost a rehearsal to find.** The script leaves alone
any supplier-subject Friend whose supplier has a branch, a bill account or a bill, because such a
business genuinely does sell to the shelter and `0336` allows it to be a Friend as well. That rule
is not obvious from the schema, and it was not in the first design: the mirror run in the
`bills-vet-remap` stream **refused on UAT**, because UAT's Friends pointed at UAT suppliers the
production export did not have. The guard working is what kept that from happening on production.

**The next shelter is the reader.** Lanna will not need this again, but a shelter that files a
sponsor as a supplier will, and the script carries both the move and the proof: it reads every
column of the affected `shelter_friends` rows before and again afterwards and prints anything that
differs, rather than asserting the blurb, logo, discount note, sort order, published flag and Thai
translations survived.

**It ran from a working copy, which was right at the time and is not where it should live.** Getting
the fix done mattered more than filing it, and `#frpar`'s third task says exactly that. The cost of
leaving it there was that the only copy of it sat untracked in a worktree, where a `/clean-streams`
sweep would have taken it — protected by nothing except `worktree.mjs done` refusing a dirty tree.

## What this PR does not claim

It does not re-run the fix and does not re-measure production. The dry run recorded in
`docs/test-plans/partner-friends-script.md` was against the **dev** project, where it found one
supplier-subject Friend with two branches and refused it — which exercises the refusal rule rather
than the move. The production outcome rests on the 2026-12-12 run, its read-back, and Lutan's
confirmation.
