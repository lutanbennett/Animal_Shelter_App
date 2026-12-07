/**
 * The resident playing cards (#tapcd): the pure half of /enclosures/playing-cards. The sheet's measurements are the shelter's own
 * printed template: an ISO ID-1 card with a 34 mm photo column, two across and five down on A4 portrait with 10 mm margins.
 */
import { residentTagPath } from "./links.ts";

export const SHEET = { cardW: 85.6, cardH: 54, photoW: 34, gutter: 2.6, rowGap: 1.5, margin: 10, perPage: 10 } as const;

export type BothLanguages = { en: string | null; th: string | null };

export type PlayingCard = {
  id: string;
  code: string;
  name: string;
  thaiName: string | null;
  sex: BothLanguages;
  year: string | null;
  description: BothLanguages;
  /** Drive file ids a visitor may see, the profile photo first. */
  photos: string[];
};

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

/** "~2018 / 2561": the year is worked out from an estimated age, so it says so. Buddhist year = CE + 543. */
export function birthYears(ageYears: number | null, estimatedOn: string | null, now: number = Date.now()): string | null {
  if (ageYears == null) return null;
  const at = estimatedOn ? new Date(estimatedOn).getTime() : now;
  const year = new Date(at - ageYears * MS_PER_YEAR).getUTCFullYear();
  return `~${year} / ${year + 543}`;
}

const THAI = /[฀-๿]/;

/** The text as typed goes under its own language; the other language is filled only by an approved translation. */
export function bothLanguages(original: string | null, translated: { en?: string; th?: string } | undefined): BothLanguages {
  const out: BothLanguages = { en: null, th: null };
  const source = original?.trim();
  if (!source) return out;
  const from = THAI.test(source) ? "th" : "en";
  const to = from === "th" ? "en" : "th";
  out[from] = source;
  out[to] = translated?.[to]?.trim() || null;
  return out;
}

export type PhotoRow = {
  drive_file_id: string | null;
  sub_folder: string | null;
  media_kind: string | null;
  file_name: string | null;
  approval: string | null;
};

const VIDEO = /[.](mp4|mov|m4v|webm|mkv|avi|3gp|mpg|mpeg|wmv)\s*$/i;
const isMedical = (p: PhotoRow) => (p.sub_folder ?? "").trim().toLowerCase() === "medical";

/**
 * Which of one resident's attachments may go on a fence: the test public_resident_cards applies to the profile photo (0391),
 * applied to all of them. A file also filed as medical is out, whatever its other row says. The profile photo comes first.
 */
export function offerablePhotos(rows: PhotoRow[], profileId: string | null): string[] {
  const medical = new Set(rows.filter(isMedical).map((p) => p.drive_file_id));
  const ids = rows
    .filter(
      (p) =>
        p.approval === "public_ok" &&
        !isMedical(p) &&
        (p.media_kind ?? "photo") === "photo" &&
        !VIDEO.test(p.file_name ?? "") &&
        !medical.has(p.drive_file_id),
    )
    .map((p) => p.drive_file_id)
    .filter((id): id is string => !!id);
  if (profileId) ids.unshift(profileId);
  return [...new Set(ids)];
}

/** The chip list, in the order given, which is the order of the sheet: across, then down. */
export function pairingList(cards: Pick<PlayingCard, "code" | "name" | "thaiName">[], origin: string, shelterName = "") {
  const lines = [
    `Playing cards${shelterName ? " for " + shelterName : ""}: ${cards.length} chips to write. Same order as the sheet: left to right, then down.`,
    "",
  ];
  cards.forEach((c, i) => {
    const where = `sheet ${Math.floor(i / SHEET.perPage) + 1}, card ${(i % SHEET.perPage) + 1}`;
    lines.push(
      `${String(i + 1).padStart(3)}.  ${c.code}  ${c.name}${c.thaiName ? ` (${c.thaiName})` : ""}  [${where}]`,
      `      ${origin}${residentTagPath(c.code)}`,
    );
  });
  return lines.join("\n") + "\n";
}
