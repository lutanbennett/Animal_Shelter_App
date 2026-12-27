import type { CardKey } from "./permissions/cards";
import type { ReleaseNote } from "./releases";

/** Reading a release note's text and audience tag (the tags are described on `ReleaseNote` in releases.ts). */
export const noteText = (note: ReleaseNote): string =>
  typeof note === "string" ? note : note.text;

export const noteAdmin = (note: ReleaseNote): boolean =>
  typeof note !== "string" && "admin" in note && note.admin === true;

export const notePlatform = (note: ReleaseNote): boolean =>
  typeof note !== "string" && "platform" in note && note.platform === true;

export const noteCards = (note: ReleaseNote): CardKey[] | undefined =>
  typeof note === "string" || !("cards" in note) ? undefined : note.cards;
