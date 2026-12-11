/**
 * The identity of a procedure type's NAME, so "X-ray", "x-ray", "Xray" and "X ray" are one type (#drtre).
 * Type names come from the data (a person types a new one on the procedure form), so the duplicate is stopped
 * where it is made, not tidied where it is shown. Letters and digits only, lower case.
 */
export function procedureTypeKey(name: string): string {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}
