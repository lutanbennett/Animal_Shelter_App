// Which sentence the Daily backup tile shows. Pure, so the three "nothing to show" cases are pinned by a test (#bkloc).
export type BackupTileCase = "settingsFault" | "notReported" | "none" | "notFound" | "ok" | "stale";

export function backupTileCase(
  state: string,
  facts: { newest: unknown; notReported?: boolean } | null | undefined,
): BackupTileCase {
  if (!facts) return "settingsFault"; // this machine was not told where backups are kept; the tile's error says so
  if (!facts.newest) {
    if (state === "off") return "none"; // not a scheduled environment
    return facts.notReported ? "notReported" : "notFound"; // job silent so far vs. looked and found nothing
  }
  return state === "ok" ? "ok" : "stale";
}
