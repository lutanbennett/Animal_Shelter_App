// What the mirror holds and how much room its disk has left (#pigrw). Measured after each run and written into
// status.json as `disk`; src/lib/status/pi-jobs.ts judges it. Never fails a run: an unreadable figure is null.
import fs from "node:fs";
import path from "node:path";

/** Days of samples kept: the window the growth rate is measured over. */
export const SAMPLE_DAYS = 30;

/** Total size of every file under `dir`. A folder that cannot be read (lost+found) is skipped. */
export function bytesUnder(dir) {
  let total = 0;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += bytesUnder(p);
    else if (e.isFile()) {
      try {
        total += fs.statSync(p).size;
      } catch {
        // gone between the listing and the stat
      }
    }
  }
  return total;
}

/** One sample per UTC day (the newest wins), the last SAMPLE_DAYS days only. */
export function addSample(previous, at, bytes) {
  const day = (s) => s.slice(0, 10);
  const cutoff = Date.parse(at) - SAMPLE_DAYS * 86_400_000;
  const kept = (Array.isArray(previous) ? previous : []).filter(
    (s) => typeof s?.at === "string" && typeof s.bytes === "number" && Date.parse(s.at) >= cutoff && day(s.at) !== day(at),
  );
  return [...kept, { at, bytes }];
}

/**
 * `usedBytes` and `freeBytes` are what df shows: free is what an ordinary user may still write (ext4 keeps a reserve),
 * so used + free is a little under the partition's size.
 */
export function measureDisk(dest, previous, at = new Date().toISOString(), statfs = fs.statfsSync) {
  try {
    const s = statfs(dest);
    const mirrorBytes = bytesUnder(dest);
    return {
      mirrorBytes,
      usedBytes: (s.blocks - s.bfree) * s.bsize,
      freeBytes: s.bavail * s.bsize,
      samples: addSample(previous?.samples, at, mirrorBytes),
    };
  } catch (e) {
    console.error(`drive-mirror: could not measure the disk: ${e.message}`);
    return null;
  }
}
