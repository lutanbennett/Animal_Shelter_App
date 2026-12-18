/**
 * The pure half of holding an emailed file while a shelter's Drive is disconnected (#emhld t2, tables 0561). No I/O and no imports,
 * so tests can load it; email-holding.ts supplies the real database and platform Drive.
 */

/** 0561's held_files_within_limits() refuses at this age; checked here too so nothing is uploaded only to be refused. */
export const HOLD_DAYS = 7;

export type Refusal = "expired" | "full";

/** messageKey is an email's '<Message-ID>#<n>'; null for an upload in the app, which has nothing to redeliver. */
export type HeldItem = { messageKey: string | null; name: string; mimeType: string; content: Blob; size: number };

export type HoldDeps = {
  alreadyHeld: (messageKey: string) => Promise<boolean>;
  /** mark_drive_disconnected: the first time this disconnection was seen, with what the cap allows. */
  state: () => Promise<{ disconnectedSince: string; capBytes: number; waitingBytes: number }>;
  upload: (item: HeldItem) => Promise<string>;
  /** Inserts the held_files row. "already" is a unique violation; a Refusal is the trigger's. Anything else throws. */
  insert: (item: HeldItem, platformFileId: string) => Promise<"held" | "already" | Refusal>;
  remove: (platformFileId: string) => Promise<void>;
};

export type HoldResult = "held" | "already" | Refusal;

export async function holdFile(item: HeldItem, deps: HoldDeps, now: Date = new Date()): Promise<HoldResult> {
  if (item.messageKey !== null && (await deps.alreadyHeld(item.messageKey))) return "already";
  const { disconnectedSince, capBytes, waitingBytes } = await deps.state();
  if (now.getTime() >= Date.parse(disconnectedSince) + HOLD_DAYS * 86_400_000) return "expired";
  if (waitingBytes + item.size > capBytes) return "full";
  const id = await deps.upload(item);
  let result: HoldResult;
  try {
    result = await deps.insert(item, id);
  } catch (err) {
    await deps.remove(id).catch(() => {});
    throw err;
  }
  if (result !== "held") await deps.remove(id).catch(() => {});
  return result;
}

/** The refusal the trigger raised (held_files.full / held_files.expired), or null for any other error. */
export function refusalFromMessage(message: string): Refusal | null {
  return message.includes("held_files.full") ? "full" : message.includes("held_files.expired") ? "expired" : null;
}

/**
 * The normal filing first; hold only when `holdable` says the failure is a connection that exists and does not work. Never connected and
 * every other failure are re-thrown, so they stay as they were.
 */
export async function fileOrHold(file: () => Promise<void>, holdable: (err: unknown) => boolean, hold: () => Promise<HoldResult>): Promise<"filed" | HoldResult> {
  try {
    await file();
    return "filed";
  } catch (err) {
    if (!holdable(err)) throw err;
    return hold();
  }
}

/** The plain reason in the bounce. `kept` is how many other attachments of this email were already taken, so they are not re-sent. */
export function bounceReason(refusal: Refusal, what: "invoice" | "document", kept: number): string {
  const why =
    refusal === "expired"
      ? `The shelter's file storage has been disconnected for more than ${HOLD_DAYS} days, so this ${what} could not be kept.`
      : `The shelter's file storage is disconnected and its holding area is full, so this ${what} could not be kept.`;
  const rest = kept > 0 ? ` ${kept} other attachment${kept === 1 ? " was" : "s were"} kept; do not send ${kept === 1 ? "it" : "them"} again.` : "";
  return `${why} Please contact the shelter, then send it again.${rest}`;
}
