// One standing GitHub issue per red nightly workflow (#shrec.t5). Run by .github/workflows/nightly-watch.yml
// after each of the four nightly workflows finishes. Red: open an issue, or comment on the open one. Green: comment and close.
// The public repo means the issue holds only the workflow name and a link to the run: no table names, no output, no secrets.
//   env: WORKFLOW_NAME, RUN_URL, CONCLUSION, GH_TOKEN, GITHUB_REPOSITORY;  --dry-run prints the decision and calls nothing.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { exitWith } from "./lib/exit.mjs";

export const titleFor = (name) => `Nightly check red: ${name}`;

// openIssue: number of the open issue with that title, or null.
export function plan(conclusion, openIssue) {
  const red = conclusion === "failure" || conclusion === "timed_out";
  if (red) return openIssue ? { do: "comment" } : { do: "create" };
  if (conclusion === "success" && openIssue) return { do: "close" };
  return { do: "nothing" };
}

// Does what plan() decided, through the `gh` it is handed. "nothing" calls nothing: every branch is named, with no early exit to
// fall past (exitWith() sets the code and returns, it does not stop the script; that ran `gh issue comment null` on green nights).
export function act(p, { name, url, open }, gh) {
  if (p.do === "create") {
    gh("issue", "create", "--title", titleFor(name), "--body",
      `The scheduled workflow **${name}** failed. Latest run: ${url}\n\nThis issue stays open while the check is red, gets a comment on each red run, and closes itself when a run passes. Opened by nightly-watch.yml; it carries no check output because the repository is public.`);
  } else if (p.do === "comment") {
    gh("issue", "comment", String(open), "--body", `Still red: ${url}`);
  } else if (p.do === "close") {
    gh("issue", "comment", String(open), "--body", `Green again: ${url}`);
    gh("issue", "close", String(open));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { WORKFLOW_NAME: name, RUN_URL: url, CONCLUSION: conclusion } = process.env;
  if (!name || !url || !conclusion) throw new Error("WORKFLOW_NAME, RUN_URL and CONCLUSION are required");
  const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
  const found = JSON.parse(gh("issue", "list", "--state", "open", "--limit", "100", "--json", "number,title"));
  const open = found.find((i) => i.title === titleFor(name))?.number ?? null;
  const p = plan(conclusion, open);
  console.log(`${name}: ${conclusion}, open issue ${open ?? "none"} -> ${p.do}`);
  if (!process.argv.includes("--dry-run")) act(p, { name, url, open }, gh);
  await exitWith(0);
}
