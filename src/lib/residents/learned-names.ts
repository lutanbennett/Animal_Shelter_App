// Remembered animal names (#lrnnm t4, docs/decisions/2026-12-20-learned-names-design.md sections 3-5).
// Pure rules, no database: the app and scripts/load-visit-docs.mjs both call them (Node strips the types, as near-names.ts).
// The tidy rule is the TypeScript twin of learned_name_key() in migration 0602; the tests hold the two to the same cases.

const ZERO_WIDTH = /[\u200B\u200C\u200D\u2060\uFEFF]/g;
const EDGE = " \t\r\n.,;:!?'\"`()[]{}<>-_/\\*#|";

/** NFC, zero-width characters removed, whitespace collapsed, surrounding punctuation stripped, case-folded. Thai and English alike. */
export function learnedNameKey(text: string | null | undefined): string {
  const s = (text ?? "").normalize("NFC").replace(ZERO_WIDTH, "").replace(/\s+/g, " ");
  let a = 0;
  let b = s.length;
  while (a < b && EDGE.includes(s[a])) a++;
  while (b > a && EDGE.includes(s[b - 1])) b--;
  return s.slice(a, b).toLowerCase();
}

export type RememberedResident = { id: string; name: string; code: string | null; deceased: boolean };

/**
 * What a printed name means to the remembered list. Exact after tidying is the only automatic match:
 *   none      nothing is remembered under that name
 *   one       one living animal: the caller may use it
 *   deceased  one animal that has died: OFFERED, marked, never applied silently
 *   question  two or more animals (living or not): show them all, never pick
 */
export type NameResolution =
  | { status: "none" }
  | { status: "one"; resident: RememberedResident }
  | { status: "deceased"; resident: RememberedResident }
  | { status: "question"; candidates: RememberedResident[] };

export function resolveRememberedName(printed: string, held: { printed_name: string; resident: RememberedResident }[]): NameResolution {
  const key = learnedNameKey(printed);
  if (!key) return { status: "none" };
  const seen = new Map<string, RememberedResident>();
  for (const h of held) if (learnedNameKey(h.printed_name) === key) seen.set(h.resident.id, h.resident);
  const hits = [...seen.values()];
  if (hits.length === 0) return { status: "none" };
  if (hits.length > 1) return { status: "question", candidates: hits };
  return hits[0].deceased ? { status: "deceased", resident: hits[0] } : { status: "one", resident: hits[0] };
}

/**
 * Whether a person's correction should be saved: only a PERSON's re-pointing of a name that was read (never the machine's own guess,
 * never a name that is already the animal's own name once tidied, never an empty one).
 */
export function shouldLearn(printed: string | null | undefined, residentName: string, byPerson: boolean): boolean {
  if (!byPerson) return false;
  const key = learnedNameKey(printed);
  return key !== "" && key !== learnedNameKey(residentName);
}
