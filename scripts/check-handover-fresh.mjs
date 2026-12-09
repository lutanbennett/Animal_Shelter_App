#!/usr/bin/env node
/**
 * Is the local docs/planner-handover.md behind origin/main's copy? (#hvstl)
 *
 * ADVISORY: always exits 0, prints CURRENT, STALE or UNKNOWN. Not in CI on purpose: matches
 * check-release-handover.mjs and the permanently advisory test-plan
 * (docs/decisions/2026-12-09-planner-handover-freshness-advisory.md).
 *
 *   node scripts/check-handover-fresh.mjs [repo-root] [ref]   (both injectable for fixtures)
 */
import { fileURLToPath } from "node:url";
import { checkHandoverFresh } from "./lib/handover-fresh.mjs";

const root = process.argv[2] ?? fileURLToPath(new URL("..", import.meta.url));
const r = checkHandoverFresh(root, process.argv[3] ?? "origin/main");
console.log(`${r.status}: ${r.detail}`);
