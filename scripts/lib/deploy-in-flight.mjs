// Which processes in a process table are a deploy, or an OpenNext build, in flight?
// Pure, so it can be tested without one running. scripts/guard-deploy-in-flight.mjs
// is the command.
//
// Not scoped to one checkout: the release command is `node scripts/deploy.mjs …`,
// a relative path, so its command line does not say which folder it runs in. A
// run anywhere on this machine counts, which errs towards waiting.

const SIGNS = [
  /(^|[\\/\s"'])deploy\.mjs(?=["'\s]|$)/i,
  /(^|[\\/\s"'])locked-opennext-build\.mjs(?=["'\s]|$)/i,
  /@opennextjs[\\/]cloudflare[\\/]dist[\\/]cli[\\/]index\.js["']?\s+(build|deploy)\b/i,
];

/** The node processes that are deploying or building. `--plan` stops before the build, so it is not one. */
export function pickDeployRuns(table, selfPid = process.pid) {
  return table
    .filter((p) => p.ProcessId !== selfPid && /^node(\.exe)?$/i.test(p.Name ?? ""))
    .filter((p) => SIGNS.some((re) => re.test(p.CommandLine ?? "")) && !/\s--plan(\s|$)/.test(p.CommandLine))
    .map((p) => ({ pid: p.ProcessId, cmd: p.CommandLine }));
}

/** Why `main` must not be moved right now, or null. A table that could not be read is a reason, not an all-clear. */
export function deployInFlightRefusal(table, selfPid = process.pid) {
  if (!table) {
    return (
      "I could not read the list of running programs, so I cannot tell whether a deploy is running.\n" +
      "  I am stopping rather than guessing. Do not move main until this check can answer."
    );
  }
  const found = pickDeployRuns(table, selfPid);
  if (found.length === 0) return null;
  const lines = found.map((r) => `    pid ${r.pid}: ${r.cmd.slice(0, 160)}`).join("\n");
  return (
    `a deploy or OpenNext build is running, so do not move main yet.\n${lines}\n` +
    "  Wait for it to finish, then run this again. Do NOT stop these processes: that breaks the deploy."
  );
}
