import { BILL_TYPES, type DocumentType } from "./document-types";

const RESIDENT_PATH = /^\/residents\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/|$)/i;

/** The resident whose page this address is on, or null. */
export function residentIdFromPath(pathname: string): string | null {
  return RESIDENT_PATH.exec(pathname)?.[1] ?? null;
}

/** Drive disconnected (#emhld t6, #hldrs t1): only a file bound for the Bills inbox, or a photo of a resident (their own photo route holds it), can be taken and held. */
export function canHold(type: DocumentType, residentId: string | null): boolean {
  return BILL_TYPES.includes(type) || ((type === "resident_photo" || type === "shelter_photo") && residentId !== null);
}
