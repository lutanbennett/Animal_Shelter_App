// Latest scheduled run of each nightly workflow: red since when, or silent too long.
// Shared by check-planner-preflight.mjs. Pure `judge` is unit-tested; `fetchRuns` shells out to `gh`.
// "Could not tell" is its own verdict and is never "fine".
import { execFileSync } from "node:child_process";

export const NIGHTLY = ["tenancy-shared-tables.yml", "tenancy-catalogue.yml", "tenancy-canary.yml", "advisories.yml"];
export const STALE_HOURS = 48;

// runs: newest first, [{conclusion, createdAt}]; null = gh could not answer.
export function judge(file, runs, now = Date.now()) {
  if (!runs) return { file, status: "UNKNOWN", detail: "could not tell (gh missing, refused or offline)" };
  const done = runs.filter((r) => r.conclusion);
  if (!done.length) return { file, status: "UNKNOWN", detail: "no finished scheduled run found" };
  const hours = (now - Date.parse(done[0].createdAt)) / 36e5;
  if (hours > STALE_HOURS) return { file, status: "STALE", detail: `last ran ${Math.round(hours)} hours ago` };
  if (done[0].conclusion === "success") return { file, status: "GREEN", detail: "latest run succeeded" };
  let since = done[0];
  for (const r of done) { if (r.conclusion === "success") break; since = r; }
  return { file, status: "RED", detail: `${done[0].conclusion}, red since ${since.createdAt.slice(0, 10)}` };
}

export function fetchRuns(file) {
  try {
    const out = execFileSync("gh", ["run", "list", "--workflow", file, "--event", "schedule", "--limit", "10",
      "--json", "conclusion,createdAt"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30000 });
    return JSON.parse(out);
  } catch { return null; }
}

export const checkNightly = (now = Date.now()) => NIGHTLY.map((f) => judge(f, fetchRuns(f), now));
