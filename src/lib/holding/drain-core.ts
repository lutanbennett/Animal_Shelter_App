/**
 * The pure half of draining the holding area (#emhld t3): one held file, in the order that makes a second run harmless. No I/O and no
 * imports, so tests can load it; drain-held.ts supplies the real database and Drives.
 *
 * The order: (1) file it into its triage inbox under the HELD ROW'S OWN ID, so a retry meets the row it already made instead of a second;
 * (2) set filed_at / filed_to_id; (3) only then delete the held copy and stamp held_copy_deleted_at. A crash between any two steps leaves
 * a state the next run finishes: nothing is lost and nothing is filed twice.
 */
export type HeldRow = { id: string; inbox: "bills" | "medical" | "record"; filed_at: string | null; held_copy_deleted_at: string | null; platform_file_id: string };

export type DrainDeps = {
  download: (platformFileId: string) => Promise<Blob>;
  /** Idempotent: a row already made under this id counts as done. */
  fileIntoInbox: (row: HeldRow, content: Blob) => Promise<void>;
  markFiled: (row: HeldRow) => Promise<void>;
  /** A held copy already gone (Drive 404) is fine. */
  deleteHeldCopy: (platformFileId: string) => Promise<void>;
  markCopyDeleted: (row: HeldRow) => Promise<void>;
  recordError: (row: HeldRow, message: string) => Promise<void>;
};

export type DrainOutcome = "filed" | "cleaned" | "left" | "failed";

export async function drainOne(row: HeldRow, deps: DrainDeps): Promise<DrainOutcome> {
  // A record upload has no inbox to go to yet (#emhld t6 onward): it keeps waiting, untouched.
  if (row.inbox === "record") return "left";
  if (row.held_copy_deleted_at) return "left";
  let outcome: DrainOutcome = "cleaned";
  try {
    if (!row.filed_at) {
      await deps.fileIntoInbox(row, await deps.download(row.platform_file_id));
      await deps.markFiled(row);
      outcome = "filed";
    }
    await deps.deleteHeldCopy(row.platform_file_id);
    await deps.markCopyDeleted(row);
    return outcome;
  } catch (err) {
    await deps.recordError(row, err instanceof Error ? err.message : String(err)).catch(() => {});
    return "failed";
  }
}
