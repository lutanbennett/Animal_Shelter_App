import test from "node:test";
import assert from "node:assert/strict";
import { testDeployProblems } from "./test-deploy-guard.mjs";

test("clean main is allowed", () => assert.deepEqual(testDeployProblems({ branch: "main", dirty: "" }), []));
test("a branch is refused", () => assert.equal(testDeployProblems({ branch: "claude/x", dirty: "" }).length, 1));
test("a dirty tree is refused", () => assert.equal(testDeployProblems({ branch: "main", dirty: " M a.ts" }).length, 1));
test("--allow-branch passes both", () => assert.deepEqual(testDeployProblems({ branch: "claude/x", dirty: " M a", allowBranch: true }), []));
test("detached HEAD equal to origin/main is allowed", () => assert.deepEqual(testDeployProblems({ branch: "HEAD", dirty: "", head: "abc", originMain: "abc" }), []));
test("detached HEAD at another commit is refused", () => assert.equal(testDeployProblems({ branch: "HEAD", dirty: "", head: "abc", originMain: "def" }).length, 1));
test("detached at origin/main but dirty is refused", () => assert.equal(testDeployProblems({ branch: "HEAD", dirty: " M a", head: "abc", originMain: "abc" }).length, 1));
test("a branch whose head equals origin/main is still refused", () => assert.equal(testDeployProblems({ branch: "claude/x", dirty: "", head: "abc", originMain: "abc" }).length, 1));
