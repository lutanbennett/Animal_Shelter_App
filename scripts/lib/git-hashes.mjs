import { spawnSync } from "node:child_process";

/**
 * The git blob id of each file, in the order given: `{ hashes, error }`, where
 * `error` is null only when every path got one.
 *
 * The paths go in on stdin. As arguments, about 630 migration paths pass
 * Windows' 32,767-character command limit and git never starts
 * (docs/decisions/2026-12-25-migration-hash-by-stdin.md).
 */
export function gitHashes(paths, cwd) {
  if (!paths.length) return { hashes: [], error: null };
  const r = spawnSync("git", ["hash-object", "--stdin-paths"], {
    encoding: "utf8",
    cwd,
    input: paths.map((path) => `${path}\n`).join(""),
  });
  const hashes = (r.stdout ?? "").trim().split("\n").filter(Boolean);
  if (r.status !== 0) return { hashes, error: (r.stderr || r.error?.message || "git hash-object failed").trim() };
  if (hashes.length !== paths.length) return { hashes, error: `${hashes.length} hash(es) for ${paths.length} file(s)` };
  return { hashes, error: null };
}
