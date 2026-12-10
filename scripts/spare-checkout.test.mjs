import assert from "node:assert/strict";
import { test } from "node:test";

import { isSpareCheckout, isSpareHolder } from "./lib/spare-checkout.mjs";

// A real backslash without typing one through a shell. Git Bash rewrites an argument holding
// `C:\...` into a Windows path list, which made two of these cases fail spuriously when they
// were first run as `node -e "..."` (2026-12-10). The failure looked exactly like a bug in the
// code. Building the separator here keeps the test honest wherever it is run from.
const B = String.fromCharCode(92);

test("the app's two spare-checkout locations are both recognised", () => {
  // <repo>-worktrees/<name> — the sibling folder, in use since at least 19 Oct 2026 and the one
  // that went unswept for seven weeks because only the other was known.
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_App-worktrees/expense-less-precise-schema-dcf6dc"), true);
  assert.equal(isSpareCheckout(`C:${B}Development${B}Animal_Shelter_App-worktrees${B}eager-dijkstra-16f0cf`), true);

  // <repo>/.claude/worktrees/<name> — the older location, never retired.
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_App/.claude/worktrees/check-harness-crashes-7231c4"), true);
  assert.equal(isSpareCheckout(`C:${B}Development${B}Animal_Shelter_App${B}.claude${B}worktrees${B}foo-123`), true);
});

test("no checkout of ours is ever taken for a spare", () => {
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_App"), false, "the main checkout");
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_Backlog"), false, "the backlog worktree");
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_chip-line-international"), false, "an ordinary stream");

  // The trap the containing-folder test exists for: a feature may be named anything, including
  // something ending in -worktrees. Matching the leaf would hide a real stream from `list`.
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_tidy-worktrees"), false, "a stream whose feature ends in -worktrees");

  // Only `.claude/worktrees` counts for the in-repo location, not any folder called worktrees.
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_App/worktrees/x"), false);

  // The holder folder is not itself a checkout.
  assert.equal(isSpareCheckout("C:/Development/Animal_Shelter_App-worktrees"), false);
  assert.equal(isSpareCheckout(""), false);
});

test("the holder folder is never a husk", () => {
  // It begins with the stream prefix, holds no .git and is no registered worktree, so it met
  // every condition the husk scan tested — and husks are proposed for deletion, so one
  // confirmation would have removed it under a live app-cut session.
  assert.equal(isSpareHolder("Animal_Shelter_App-worktrees"), true);
  assert.equal(isSpareHolder("Animal_Shelter_chip-line-international"), false);
  assert.equal(isSpareHolder("Animal_Shelter_App"), false);
});
