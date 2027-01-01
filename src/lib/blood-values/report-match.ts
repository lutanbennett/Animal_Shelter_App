// Does a lab report's patient look like the animal chosen for it? (#btchk t4)
// Shared by scripts/upload-blood-work.mjs, which refuses until a person has said
// yes, and the blood test form, which warns about what a person types. Pure.
//
// It warns rather than guesses: a close spelling is NOT a match (the person rules
// on it), and a species or sex it does not recognise is reported as "cannot tell"
// rather than passed. What the report does not print, or what the animal's record
// does not say, is not compared.

import { nameParts, normaliseName, otherNameList } from "../residents/near-names.ts";

export type ReportPatient = { names?: readonly string[] | null; species?: string | null; sex?: string | null };
export type ChosenAnimal = {
  name: string | null;
  thaiName?: string | null;
  otherNames?: string | null;
  species?: string | null;
  sex?: string | null;
};
export type MatchField = "name" | "species" | "sex";
/** `onReport` is the words as given; `onRecord` what the record says (a name, "Dog"/"Cat", "Male"/"Female"). */
export type Mismatch = { field: MatchField; onReport: string; onRecord: string; unrecognised: boolean };

/** A name and the parts in its brackets or either side of a slash: "Mom (Coffee)" is mom, coffee and both together. */
function nameForms(text: string): string[] {
  const { core, tags } = nameParts(text);
  const slashed = text.split("/").map((part) => nameParts(part).core);
  return [normaliseName(text), core, ...tags, ...slashed].filter(Boolean);
}

const SPECIES: Record<string, "Dog" | "Cat"> = {
  dog: "Dog", canine: "Dog", "สุนัข": "Dog", "หมา": "Dog", "ໝາ": "Dog",
  cat: "Cat", feline: "Cat", "แมว": "Cat", "ແມວ": "Cat",
};

// Neutered forms count as the sex they started as.
const SEX: Record<string, "Male" | "Female"> = {
  m: "Male", male: "Male", mc: "Male", mn: "Male", "male neutered": "Male", "male castrated": "Male",
  "neutered male": "Male", "castrated male": "Male", "ผู้": "Male", "เพศผู้": "Male", "ผู้ ทำหมัน": "Male", "ຜູ້": "Male",
  f: "Female", female: "Female", fs: "Female", "female spayed": "Female", "spayed female": "Female",
  "เมีย": "Female", "เพศเมีย": "Female", "เมีย ทำหมัน": "Female", "ແມ່": "Female",
};

/** Printed to say "not known": nothing to compare. */
const BLANK = new Set(["", "unknown", "n a", "na", "not stated", "ไม่ระบุ"]);

export function reportMismatches(patient: ReportPatient, animal: ChosenAnimal): Mismatch[] {
  const out: Mismatch[] = [];

  const names = (patient.names ?? []).map((n) => String(n).trim()).filter(Boolean);
  if (names.length) {
    const known = new Set(
      [animal.name, animal.thaiName]
        .flatMap((n) => (n ? nameForms(n) : []))
        .concat(otherNameList(animal.otherNames)),
    );
    if (!names.some((n) => nameForms(n).some((form) => known.has(form)))) {
      out.push({ field: "name", onReport: names.join(", "), onRecord: animal.name ?? "", unrecognised: false });
    }
  }

  const compare = (field: "species" | "sex", words: Record<string, string>) => {
    const given = String(patient[field] ?? "").trim();
    const recorded = String(animal[field] ?? "").trim();
    const key = normaliseName(given);
    if (BLANK.has(key) || !recorded) return;
    const read = words[key];
    if (read?.toLowerCase() !== recorded.toLowerCase()) {
      out.push({ field, onReport: given, onRecord: recorded, unrecognised: !read });
    }
  };
  compare("species", SPECIES);
  compare("sex", SEX);
  return out;
}
