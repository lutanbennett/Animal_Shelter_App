import test from "node:test";
import assert from "node:assert/strict";
import { testDeployProblems } from "./test-deploy-guard.mjs";

test("clean main is allowed", () => assert.deepEqual(testDeployProblems({ branch: "main", dirty: "" }), []));
test("a branch is refused", () => assert.equal(testDeployProblems({ branch: "claude/x", dirty: "" }).length, 1));
test("a dirty tree is refused", () => assert.equal(testDeployProblems({ branch: "main", dirty: " M a.ts" }).length, 1));
test("--allow-branch passes both", () => assert.deepEqual(testDeployProblems({ branch: "claude/x", dirty: " M a", allowBranch: true }), []));
