// The Worker's size against Cloudflare's limit, printed at every deploy (#cfsiz t3,
// docs/decisions/2026-12-26-worker-size-meter.md). The limit is 64 MiB uncompressed; static assets are
// not in wrangler's "Total Upload". We read that very figure from `wrangler deploy --dry-run`, because it
// is the number Cloudflare is measured against, rather than guessing at the bundle on disk.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const LIMIT_KIB = 64 * 1024;
export const WARN_KIB = 48 * 1024;
export const STOP_KIB = 56 * 1024;
export const ALLOW_LARGE_FLAG = "--allow-large-worker";

/** wrangler prints "Total Upload: 49165.12 KiB / gzip: 9000.1 KiB". Returns KiB, or null if absent. */
export function parseTotalUpload(text) {
  const m = /Total Upload:\s*([\d,.]+)\s*(KiB|MiB)/i.exec(String(text ?? ""));
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return m[2].toLowerCase() === "mib" ? n * 1024 : n;
}

/** ok / warn / stop for a size in KiB. */
export function sizeLevel(kib) {
  return kib >= STOP_KIB ? "stop" : kib >= WARN_KIB ? "warn" : "ok";
}

const mib = (kib) => (kib / 1024).toFixed(1);

/** The lines to print, and whether the deploy must stop unless the flag is given. */
export function sizeReport({ kib, previous, growers = [], allowLarge = false }) {
  const level = sizeLevel(kib);
  const lines = [
    `deploy: Worker size ${mib(kib)} MiB of Cloudflare's 64 MiB limit (${Math.round(kib).toLocaleString("en-US")} of ${LIMIT_KIB.toLocaleString("en-US")} KiB, ${((kib / LIMIT_KIB) * 100).toFixed(0)}%). Warns at 48, stops at 56.`,
  ];
  if (previous) {
    const d = kib - previous.kib;
    lines.push(`deploy: since the last recorded deploy (${previous.when}, ${mib(previous.kib)} MiB): ${d >= 0 ? "+" : "-"}${mib(Math.abs(d))} MiB`);
  } else lines.push("deploy: no earlier figure recorded on this machine, so no change to show.");
  if (growers.length) lines.push("deploy: biggest files in the built Worker: " + growers.map((g) => `${g.name} ${mib(g.kib)} MiB`).join(", "));
  let stop = false;
  if (level === "warn") lines.push("deploy: WARNING: past 48 MiB. Cloudflare refuses the Worker at 64 MiB. Say so before adding anything big.");
  if (level === "stop") {
    if (allowLarge) lines.push(`deploy: past 56 MiB, carrying on only because ${ALLOW_LARGE_FLAG} was given.`);
    else {
      stop = true;
      lines.push(
        `deploy: STOPPED: the app is past 56 MiB, close to Cloudflare's 64 MiB hard limit. Nothing has been uploaded. ` +
          `Ask for the size to be reduced first. If you have looked and want to go on anyway, run the same command again with ${ALLOW_LARGE_FLAG}.`,
      );
    }
  }
  return { level, stop, lines };
}

/** The largest files under a directory (by bytes), as {name, kib}. Cheap: no parsing. */
export function biggestFiles(dir, n = 3) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (!e.name.endsWith(".map")) out.push({ name: e.name, kib: statSync(p).size / 1024 });
    }
  };
  if (existsSync(dir)) walk(dir);
  return out.sort((a, b) => b.kib - a.kib).slice(0, n);
}

// Gitignored (.local/): a figure is a fact about one machine's builds, and committing it would put a
// merge conflict in every deploy for no reader. Deploys run from the main checkout, so one file there.
export function readHistory(file) {
  try {
    const j = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}
export function lastFor(history, env) {
  return [...history].reverse().find((h) => h.env === env) ?? null;
}
export function record(file, entry) {
  const h = readHistory(file);
  h.push(entry);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(h.slice(-200), null, 1) + "\n");
}
