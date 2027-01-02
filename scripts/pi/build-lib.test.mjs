import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const lib = join(dirname(fileURLToPath(import.meta.url)), "build-lib.sh").split(String.fromCharCode(92)).join("/");
const sh = (cmd) => spawnSync("bash", ["-c", `source "${lib}"; ${cmd}`], { encoding: "utf8" });

test("a failed build is reported loudly, with the OOM kill named", () => {
  const r = sh("report_build_failure 137");
  assert.match(r.stderr, /DEPLOY FAILED/);
  assert.match(r.stderr, /exit code 137/);
  assert.match(r.stderr, /KILLED/);
  assert.match(r.stderr, /OLD version/);
});

test("a served version that differs from the build fails", () => {
  const r = sh("curl() { echo '{\"version\":\"0.34.0\",\"sha\":null}'; }; check_served_version http://x 0.35.0");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /DEPLOY FAILED/);
  assert.match(r.stderr, /0\.34\.0/);
});

test("a matching served version passes", () => {
  const r = sh("curl() { echo '{\"version\":\"0.35.0\",\"sha\":null}'; }; check_served_version http://x 0.35.0");
  assert.equal(r.status, 0);
});

test("prune removes an oversized .next/cache and keeps a small one", () => {
  const root = mkdtempSync(join(tmpdir(), "pc-")).split(String.fromCharCode(92)).join("/");
  const cache = `${root}/.next/cache`;
  mkdirSync(cache, { recursive: true });
  writeFileSync(`${cache}/big`, Buffer.alloc(3 * 1024 * 1024));
  const keep = sh(`prune_build_cache "${cache}" 100`);
  assert.equal(keep.status, 0);
  assert.ok(existsSync(`${cache}/big`));
  const gone = sh(`prune_build_cache "${cache}" 1`);
  assert.match(gone.stdout, /removing/);
  assert.ok(!existsSync(cache));
  assert.ok(existsSync(`${root}/.next`));
});

test("prune refuses any path that is not a .next/cache", () => {
  const root = mkdtempSync(join(tmpdir(), "pc-")).split(String.fromCharCode(92)).join("/");
  writeFileSync(`${root}/keep`, "x");
  const r = sh(`prune_build_cache "${root}" 0`);
  assert.equal(r.status, 2);
  assert.ok(existsSync(`${root}/keep`));
});

test("the probe presents the origin key, and an origin that refuses without it still reads as a failure", () => {
  // A fake origin: answers the version only when x-origin-key is right, like src/proxy.ts.
  const fake = `curl() { local k=""; while [[ $# -gt 0 ]]; do [[ "$1" == "-H" ]] && k="$2"; shift; done; [[ "$k" == "x-origin-key: s3cret" ]] && echo '{"version":"0.37.1"}' || return 22; }; sleep() { :; }`;
  const good = sh(`${fake}; check_served_version http://x 0.37.1 s3cret`);
  assert.equal(good.status, 0);
  const refused = sh(`${fake}; check_served_version http://x 0.37.1`);
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /DEPLOY FAILED/);
  assert.match(refused.stderr, /serves 'nothing'/);
});

test("origin_key_from reads ORIGIN_KEY from an env file, and prints nothing without one", () => {
  const root = mkdtempSync(join(tmpdir(), "ok-")).split(String.fromCharCode(92)).join("/");
  writeFileSync(`${root}/env`, 'A=1\nORIGIN_KEY="abc123"\n');
  assert.equal(sh(`origin_key_from "${root}/env"`).stdout.trim(), "abc123");
  assert.equal(sh(`origin_key_from "${root}/missing"`).stdout.trim(), "");
});

test("the build gets a 3072 MB heap, keeping NODE_OPTIONS already given", () => {
  assert.equal(sh("unset NODE_OPTIONS; build_node_options").stdout, "--max-old-space-size=3072");
  assert.equal(sh("export NODE_OPTIONS=--trace-warnings; build_node_options").stdout, "--trace-warnings --max-old-space-size=3072");
});

test("a heap size already given is left alone", () => {
  for (const given of ["--max-old-space-size=4096", "--max_old_space_size=4096 --trace-warnings"]) {
    assert.equal(sh(`export NODE_OPTIONS="${given}"; build_node_options`).stdout, given);
  }
});

// The line deploy-pi.sh really runs, with npm replaced by a function, with and without the `nice` prefix.
test("deploy-pi.sh's build line hands that heap to npm", () => {
  const script = readFileSync(join(dirname(lib), "deploy-pi.sh"), "utf8");
  const line = script.split("\n").find((l) => l.startsWith('NODE_OPTIONS="$(build_node_options)"'));
  assert.ok(line, "build line not found");
  for (const nice of ["", "env"]) {
    const r = sh(`export NODE_OPTIONS=--trace-warnings; npm() { echo "$NODE_OPTIONS"; }; export -f npm; NICE=(${nice}); ${nice ? line.replace("npm run build", "bash -c 'npm run build'") : line}`);
    assert.equal(r.stdout.trim(), "--trace-warnings --max-old-space-size=3072", r.stderr);
  }
});
