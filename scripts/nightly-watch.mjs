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

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { WORKFLOW_NAME: name, RUN_URL: url, CONCLUSION: conclusion } = process.env;
  const dry = process.argv.includes("--dry-run");
  if (!name || !conclusion) { console.error("WORKFLOW_NAME and CONCLUSION are required"); await exitWith(2); }
  const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
  const title = titleFor(name);
  const found = JSON.parse(gh("issue", "list", "--state", "open", "--limit", "100", "--json", "number,title"));
  const open = found.find((i) => i.title === title)?.number ?? null;
  const p = plan(conclusion, open);
  console.log(`${name}: ${conclusion}, open issue ${open ?? "none"} -> ${p.do}`);
  if (dry || p.do === "nothing") await exitWith(0);
  if (p.do === "create") {
    gh("issue", "create", "--title", title, "--body",
      `The scheduled workflow **${name}** failed. Latest run: ${url}\n\nThis issue stays open while the check is red, gets a comment on each red run, and closes itself when a run passes. Opened by nightly-watch.yml; it carries no check output because the repository is public.`);
  } else if (p.do === "comment") {
    gh("issue", "comment", String(open), "--body", `Still red: ${url}`);
  } else {
    gh("issue", "comment", String(open), "--body", `Green again: ${url}`);
    gh("issue", "close", String(open));
  }
  await exitWith(0);
}
