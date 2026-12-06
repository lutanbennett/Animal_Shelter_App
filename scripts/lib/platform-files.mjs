// The rule behind docs/platform-files-registry.json, kept import-free so the check and its test share it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// A script that talks to Google Drive's write side (or opens the Drive client at all).
export const DRIVE_TOUCH = /googleapis\.com\/(upload\/)?drive|google\.drive\(|files\.(create|update|copy)/;

export function scriptFiles(root, dir = "scripts") {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(join(root, d))) {
      const rel = `${d}/${name}`;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else if (/\.(mjs|ts)$/.test(name) && !/\.test\./.test(name)) out.push(rel);
    }
  };
  walk(dir);
  return out;
}

const exists = (root, f) => {
  try { statSync(join(root, f)); return true; } catch { return false; }
};

// APP code under src/app/platform/ is platform code: it must never reach for a shelter's Drive. The scripts half of this check never
// looked at the app, which is how uploadToProductFolder() came to put the product site's pictures in a customer's Drive (#pdsit).
// Each pattern is a way to act as, or write under, the shelter being served (or the environment's account, which is what a host with no
// shelter falls back to). Platform files use getPlatformDriveClient() and platformFolderId() instead.
export const PLATFORM_APP_DIR = "src/app/platform";
export const SHELTER_DRIVE_REACH = [
  [/\bdriveRootFolderId\b/, "driveRootFolderId() (the served shelter's Drive root)"],
  [/\bgetDriveClient\b/, "getDriveClient() (acts as the served shelter, or as the environment on a host with no shelter)"],
  [/GOOGLE_DRIVE_ROOT_FOLDER_ID/, "GOOGLE_DRIVE_ROOT_FOLDER_ID (a shelter's root)"],
  [/\bresolveDriveCredentials\b|\bfromEnv\b|shelter_drive_credentials/, "the served shelter's / the environment's Google credentials"],
];

export function platformAppFiles(root, dir = PLATFORM_APP_DIR) {
  const out = [];
  if (!exists(root, dir)) return out;
  const walk = (d) => {
    for (const name of readdirSync(join(root, d))) {
      const rel = `${d}/${name}`;
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else if (/\.(mjs|ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(rel);
    }
  };
  walk(dir);
  return out;
}

/** Problems in platform APP code: one per file and pattern. Comments are ignored so a file may say what it avoids. */
export function findAppProblems(root) {
  const problems = [];
  for (const f of platformAppFiles(root)) {
    const code = readFileSync(join(root, f), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n");
    for (const [re, what] of SHELTER_DRIVE_REACH) {
      if (re.test(code)) problems.push(`${f} is platform app code but uses ${what}. Platform files belong in PLATFORM_DRIVE_FOLDER_ID and are read and written as the platform's own Google account: use getPlatformDriveClient() and platformFolderId() (src/lib/google/drive.ts, shelter-drive-decide.ts). #pdsit`);
    }
  }
  return problems;
}

/** Returns a list of problems; empty means the registry accounts for every Drive-touching script. */
export function findProblems(registry, root) {
  const problems = [];
  const platform = new Map((registry.platformPaths ?? []).map((p) => [p.writer, p]));
  const other = new Set((registry.otherDriveWriters ?? []).map((o) => o.file));
  for (const p of registry.platformPaths ?? []) {
    for (const k of ["path", "writer", "env", "reason"]) if (!p[k]) problems.push(`platformPaths entry ${JSON.stringify(p.path ?? p)} has no ${k}`);
  }
  for (const o of registry.otherDriveWriters ?? []) if (!o.reason) problems.push(`otherDriveWriters ${o.file} has no reason`);
  for (const f of scriptFiles(root)) {
    const text = readFileSync(join(root, f), "utf8");
    if (!DRIVE_TOUCH.test(text)) continue;
    if (!platform.has(f) && !other.has(f)) {
      problems.push(`${f} writes to Google Drive but is in neither platformPaths nor otherDriveWriters of docs/platform-files-registry.json. Declare whether its files are platform files (and where they live) or a shelter's own.`);
    }
  }
  for (const f of [...platform.keys(), ...other]) {
    if (!exists(root, f)) problems.push(`${f} is in the registry but does not exist`);
  }
  // A declared platform writer must not read a shelter's root: that is the fault the registry exists to stop.
  // backup.mjs is the one named residue, recorded in its entry; #shfil does not re-point it.
  for (const [f, p] of platform) {
    if (p.env === "BACKUP_DRIVE_FOLDER_ID" || !exists(root, f)) continue;
    const code = readFileSync(join(root, f), "utf8")
      .split("\n")
      .filter((l) => !/^\s*\/\//.test(l))
      .join("\n");
    if (/env\.GOOGLE_DRIVE_ROOT_FOLDER_ID/.test(code)) problems.push(`${f} is a platform writer but reads GOOGLE_DRIVE_ROOT_FOLDER_ID (a shelter's root)`);
    if (!code.includes(p.env)) problems.push(`${f} is declared to write to ${p.env} but never reads it`);
  }
  problems.push(...findAppProblems(root));
  return problems;
}

export function readRegistry(root) {
  return JSON.parse(readFileSync(join(root, "docs/platform-files-registry.json"), "utf8"));
}
