import "server-only";
import { formatQuantity } from "@/lib/diets/options";
import { ENGLISH_WORDS, SCHEDULE_COLUMNS, describeRxSchedule, type RxSchedule } from "@/lib/prescriptions/schedule";
import { lineAmount, loadDietOptions } from "@/lib/diets/recipes";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isNamedToTheDay } from "@/lib/google/drive-names";
import { dateToYymm, dateToYyyymmdd, medicalSubFolder } from "@/lib/google/drive-client";
import {
  RESIDENT_PHOTO_SELECT,
  type PhotoProvenance,
} from "@/lib/adoption-updates/options";
import { ADOPTION_UPDATES_FOLDER } from "@/lib/google/drive-folders";

/**
 * Everything the shelter holds on one resident, in one object.
 *
 * Read once and handed to both archive artefacts — the deceased summary PDF
 * and the offline HTML index — so the two can never disagree about what was
 * in the file at the moment it was closed. Deliberately plain data (no
 * Supabase types, no React): the renderers are pure functions of this.
 */

export type ArchiveFile = {
  driveFileId: string;
  fileName: string | null;
  /**
   * Where the file sits inside the resident's own Drive folder, e.g.
   * "Photos/Shelter/2609/dog.jpg". The offline index links to this so it
   * still works once the folder has been pulled off Drive onto a local
   * disk. Null when the file predates the date/category metadata the path
   * is built from, in which case only the Drive link is offered.
   */
  relativePath: string | null;
  category: string | null;
  dateTaken: string | null;
  isProfilePhoto: boolean;
  /**
   * For a photo an adopter sent (0097): "Sent by … on … via …", so the
   * archive says where it came from like every other view of it does.
   */
  provenance?: string | null;
};

export type ArchivePlacement = {
  id: string;
  placementType: string;
  startDate: string;
  endDate: string | null;
  enclosureName: string | null;
  previousEnclosureName: string | null;
  carerName: string | null;
  notes: string | null;
};

export type ArchiveImmunization = {
  id: string;
  typeName: string | null;
  dateAdministered: string;
  administeredBy: string | null;
  batchNumber: string | null;
  notes: string | null;
};

export type ArchiveAppointment = {
  id: string;
  appointmentDate: string;
  status: string;
  clinicName: string | null;
  doctorName: string | null;
  reason: string | null;
  notes: string | null;
};

export type ArchiveDiet = {
  id: string;
  dietTypeName: string | null;
  mealsPerDay: number;
  /** "150 g a day" — the row's own figure, else the type's default for the resident's size. */
  dailyQuantity: string | null;
  startDate: string;
  endDate: string | null;
  notes: string | null;
};

export type ArchivePrescription = {
  id: string;
  medicationName: string | null;
  /** "2 tablet", "500 ml" — quantity in the medication's own unit; null on rows without a dose. */
  dose: string | null;
  frequencyLabel: string | null;
  startDate: string;
  endDate: string | null;
  notes: string | null;
};

export type ArchiveWeight = {
  id: string;
  date: string;
  weightKg: number;
  notes: string | null;
};

export type ArchiveProcedure = {
  id: string;
  procedureType: string | null;
  date: string;
  notes: string | null;
  files: ArchiveFile[];
};

export type ArchiveBloodTest = {
  id: string;
  date: string;
  type: string | null;
  results: string | null;
  files: ArchiveFile[];
};

export type ResidentArchiveRecord = {
  resident: {
    id: string;
    name: string;
    thaiName: string | null;
    otherNames: string | null;
    residentCode: string;
    species: string | null;
    breed: string | null;
    sex: string | null;
    estimatedAgeYears: number | null;
    ageEstimatedOn: string | null;
    intakeDate: string | null;
    /** Staff-only (0113); the archive is an internal record, never public. */
    microchipNumber: string | null;
    microchipImplantedOn: string | null;
    bio: string | null;
    temperamentNotes: string | null;
    pastStoryNotes: string | null;
    behaviourNotes: string | null;
    profilePhotoDriveFileId: string | null;
    originName: string | null;
    originDate: string | null;
  };
  death: {
    /** ISO timestamp of the Deceased placement. */
    date: string;
    causeOfDeath: string | null;
    notes: string | null;
  } | null;
  placements: ArchivePlacement[];
  immunizations: ArchiveImmunization[];
  appointments: ArchiveAppointment[];
  prescriptions: ArchivePrescription[];
  diets: ArchiveDiet[];
  weights: ArchiveWeight[];
  procedures: ArchiveProcedure[];
  bloodTests: ArchiveBloodTest[];
  photos: ArchiveFile[];
  /** ISO timestamp — when this snapshot was taken. */
  generatedAt: string;
};

/**
 * Residents/<Name> (<ID>)/Photos/<Category>/<YYMM>/<file> — the upload
 * route's own convention (src/app/api/residents/[id]/photos/route.ts),
 * expressed relative to the resident's folder.
 */
function photoRelativePath(
  category: string | null,
  dateTaken: string | null,
  fileName: string | null,
): string | null {
  if (!category || !dateTaken || !fileName) return null;
  // A file named on upload is in its year's folder; an older one is still in its month's (#drtre).
  const folder = isNamedToTheDay(fileName) ? dateTaken.slice(0, 4) : dateToYymm(dateTaken);
  return `Photos/${category}/${folder}/${fileName}`;
}

/**
 * Residents/<Name> (<ID>)/Adoption updates/<YYYYMMDD>/<file> — an adopter's
 * photo; sub_folder is the <YYYYMMDD> the photo route filed it under.
 */
function adoptionUpdatePhotoRelativePath(
  subFolder: string | null,
  fileName: string | null,
): string | null {
  if (!subFolder || !fileName) return null;
  return `${ADOPTION_UPDATES_FOLDER}/${subFolder}/${fileName}`;
}

/** The archive is written in English (resident-index-html.ts). */
function provenanceText(update: PhotoProvenance): string {
  const channel =
    update.channel &&
    ({ line: "LINE", facebook: "Facebook", email: "email", visit: "a visit" }[update.channel] ?? update.channel);
  return `Sent by ${update.sender?.name ?? "the adopter"} on ${update.received_on}${channel ? ` via ${channel}` : ""}`;
}

/**
 * Residents/<Name> (<ID>)/Procedures/<Type> <YYYYMMDD>/<file>. The folder
 * segment is the attachment's own sub_folder, recorded at upload time by
 * the procedure attachment route, so a later rename of the type doesn't
 * point the archive at a folder that was never created.
 */
function procedureRelativePath(
  subFolder: string | null,
  fileName: string | null,
): string | null {
  if (!subFolder || !fileName) return null;
  // Newer files record their whole path ("Medical/<year>/<MMDD>"); older ones the folder under Procedures/.
  return subFolder.startsWith("Medical/") ? `${subFolder}/${fileName}` : `Procedures/${subFolder}/${fileName}`;
}

/** Residents/<Name> (<ID>)/Blood Tests/<YYYYMMDD>/<file>. */
function bloodTestRelativePath(
  testDate: string,
  fileName: string | null,
): string | null {
  if (!fileName) return null;
  if (isNamedToTheDay(fileName)) return `${medicalSubFolder(testDate)}/${fileName}`;
  return `Blood Tests/${dateToYyyymmdd(testDate)}/${fileName}`;
}

type AttachmentRow = {
  id: string;
  owner_type: string;
  owner_id: string;
  drive_file_id: string;
  file_name: string | null;
  sub_folder: string | null;
  date_taken: string | null;
};

type ResidentRow = {
  id: string;
  name: string;
  thai_name: string | null;
  other_names: string | null;
  resident_code: string;
  species: string | null;
  size: string | null;
  breed: string | null;
  sex: string | null;
  estimated_age_years: number | null;
  age_estimated_on: string | null;
  intake_date: string | null;
  microchip_number: string | null;
  microchip_implanted_on: string | null;
  bio: string | null;
  temperament_notes: string | null;
  past_story_notes: string | null;
  behaviour_notes: string | null;
  profile_photo_drive_file_id: string | null;
  group_origins: { name: string; date: string | null } | null;
};

type PlacementRow = {
  id: string;
  placement_type: string;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  cause_of_death: string | null;
  enclosure: { name: string } | null;
  previous_enclosure: { name: string } | null;
  carer: { name: string } | null;
};

type ImmunizationRow = {
  id: string;
  date_administered: string;
  administered_by: string | null;
  batch_number: string | null;
  notes: string | null;
  immunization_types: { name: string } | null;
};

type AppointmentRow = {
  id: string;
  appointment_date: string;
  status: string;
  reason: string | null;
  doctor_name: string | null;
  notes: string | null;
  clinics: { name: string } | null;
};

type DietRow = {
  id: string;
  start_date: string;
  end_date: string | null;
  meals_per_day: number;
  diet_id: string;
  portion_factor: number | null;
  notes: string | null;
};

type PrescriptionRow = {
  id: string;
  start_date: string;
  end_date: string | null;
  dose_quantity: number | null;
  notes: string | null;
  medication: { name: string; dose_unit: string } | null;
  schedule_unit: RxSchedule["schedule_unit"];
  schedule_every: number | null;
  schedule_weekdays: number[] | null;
  schedule_month_days: number[] | null;
};

type WeightRow = {
  id: string;
  date: string;
  weight_kg: number;
  notes: string | null;
};

type ProcedureRow = {
  id: string;
  date: string;
  notes: string | null;
  procedure_types: { name: string } | null;
};

type BloodTestRow = {
  id: string;
  date: string;
  results: string | null;
  blood_test_types: { name: string } | null;
};

async function loadOwnedFiles(
  supabase: SupabaseClient,
  ownerType: "blood_test" | "procedure",
  ownerIds: string[],
): Promise<AttachmentRow[]> {
  if (ownerIds.length === 0) return [];
  const { data, error } = await supabase
    .from("attachments")
    .select("id, owner_type, owner_id, drive_file_id, file_name, sub_folder, date_taken")
    .eq("owner_type", ownerType)
    .in("owner_id", ownerIds)
    .order("uploaded_at", { ascending: true })
    .returns<AttachmentRow[]>();
  if (error) throw new Error(error.message);
  return data ?? [];
}

/**
 * Reads the whole file for one resident. Runs as the signed-in user, so
 * every table it touches is one the caller can already read (staff and
 * admins can read all of them — see the RLS in 0001).
 *
 * Throws on a query error rather than silently archiving a partial record:
 * a summary PDF missing half the medical history because one request
 * failed would be worse than no PDF at all, since it's meant to outlive
 * the database.
 */
export async function loadResidentArchiveRecord(
  supabase: SupabaseClient,
  residentId: string,
): Promise<ResidentArchiveRecord> {
  const [
    residentResult,
    placementsResult,
    immunizationsResult,
    appointmentsResult,
    prescriptionsResult,
    dietsResult,
    weightsResult,
    proceduresResult,
    bloodTestsResult,
    photosResult,
  ] = await Promise.all([
    supabase
      .from("residents")
      .select(
        "id, name, thai_name, other_names, resident_code, species, size, breed, sex, estimated_age_years, age_estimated_on, intake_date, microchip_number, microchip_implanted_on, bio, temperament_notes, past_story_notes, behaviour_notes, profile_photo_drive_file_id, group_origins(name, date)",
      )
      .eq("id", residentId)
      .limit(1)
      .returns<ResidentRow[]>(),
    // Two FKs to enclosures, so each embed names its FK (see the housing
    // section page for the same pattern).
    supabase
      .from("placement_history")
      .select(
        "id, placement_type, start_date, end_date, notes, cause_of_death, enclosure:enclosures!enclosure_id(name), previous_enclosure:enclosures!previous_enclosure_id(name), carer:picker_contacts!carer_id(name)",
      )
      .eq("resident_id", residentId)
      .order("start_date", { ascending: true })
      .returns<PlacementRow[]>(),
    supabase
      .from("immunization_records")
      .select(
        "id, date_administered, administered_by, batch_number, notes, immunization_types:picker_immunization_types(name)",
      )
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .order("date_administered", { ascending: false })
      .returns<ImmunizationRow[]>(),
    supabase
      .from("clinic_visits")
      .select("id, appointment_date, status, reason, doctor_name, notes, clinics:suppliers(name)")
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .order("appointment_date", { ascending: false })
      .returns<AppointmentRow[]>(),
    supabase
      .from("prescriptions")
      .select("id, start_date, end_date, dose_quantity, notes, medication:picker_medications(name, dose_unit), " + SCHEDULE_COLUMNS)
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .order("start_date", { ascending: false })
      .returns<PrescriptionRow[]>(),
    supabase
      .from("resident_diets")
      .select(
        "id, diet_id, start_date, end_date, meals_per_day, portion_factor, notes",
      )
      .eq("resident_id", residentId)
      .order("start_date", { ascending: false })
      .returns<DietRow[]>(),
    supabase
      .from("weight")
      .select("id, date, weight_kg, notes")
      .is("archived_at", null)
      .eq("resident_id", residentId)
      .order("date", { ascending: false })
      .returns<WeightRow[]>(),
    supabase
      .from("procedures")
      .select("id, date, notes, procedure_types(name)")
      .eq("resident_id", residentId)
      .order("date", { ascending: false })
      .returns<ProcedureRow[]>(),
    supabase
      .from("blood_tests")
      .select("id, date, results, blood_test_types(name)")
      .eq("resident_id", residentId)
      .order("date", { ascending: false })
      .returns<BloodTestRow[]>(),
    supabase
      .from("attachments")
      .select(`owner_type, owner_id, ${RESIDENT_PHOTO_SELECT}`)
      .eq("owner_type", "resident")
      .eq("owner_id", residentId)
      .eq("media_kind", "photo")
      .order("date_taken", { ascending: true })
      .returns<(AttachmentRow & { adoption_update: PhotoProvenance | null })[]>(),
  ]);

  for (const result of [
    residentResult,
    placementsResult,
    immunizationsResult,
    appointmentsResult,
    prescriptionsResult,
    dietsResult,
    weightsResult,
    proceduresResult,
    bloodTestsResult,
    photosResult,
  ]) {
    if (result.error) throw new Error(result.error.message);
  }

  const residentRow = residentResult.data?.[0];
  if (!residentRow) throw new Error("Resident not found.");

  const placementRows = placementsResult.data ?? [];
  const recipes = new Map(((await loadDietOptions(supabase, "en")).data ?? []).map((d) => [d.id, d]));
  const bloodTestRows = bloodTestsResult.data ?? [];
  const procedureRows = proceduresResult.data ?? [];

  // Blood test scans and procedure files hang off their record, not the
  // resident, so each is a second attachments query keyed by record id.
  const bloodTestFiles = await loadOwnedFiles(
    supabase,
    "blood_test",
    bloodTestRows.map((row) => row.id),
  );
  const procedureFiles = await loadOwnedFiles(
    supabase,
    "procedure",
    procedureRows.map((row) => row.id),
  );

  // The death itself is the open Deceased placement (the append-only model
  // in Section 4.1 — there is no date_of_death column to read).
  const deceasedPlacement = placementRows.find(
    (row) => row.placement_type === "Deceased" && row.end_date === null,
  );

  const profilePhotoId = residentRow.profile_photo_drive_file_id;

  return {
    resident: {
      id: residentRow.id,
      name: residentRow.name,
      thaiName: residentRow.thai_name,
      otherNames: residentRow.other_names,
      residentCode: residentRow.resident_code,
      species: residentRow.species,
      breed: residentRow.breed,
      sex: residentRow.sex,
      estimatedAgeYears: residentRow.estimated_age_years,
      ageEstimatedOn: residentRow.age_estimated_on,
      intakeDate: residentRow.intake_date,
      microchipNumber: residentRow.microchip_number,
      microchipImplantedOn: residentRow.microchip_implanted_on,
      bio: residentRow.bio,
      temperamentNotes: residentRow.temperament_notes,
      pastStoryNotes: residentRow.past_story_notes,
      behaviourNotes: residentRow.behaviour_notes,
      profilePhotoDriveFileId: profilePhotoId,
      originName: residentRow.group_origins?.name ?? null,
      originDate: residentRow.group_origins?.date ?? null,
    },
    death: deceasedPlacement
      ? {
          date: deceasedPlacement.start_date,
          causeOfDeath: deceasedPlacement.cause_of_death,
          notes: deceasedPlacement.notes,
        }
      : null,
    placements: placementRows.map((row) => ({
      id: row.id,
      placementType: row.placement_type,
      startDate: row.start_date,
      endDate: row.end_date,
      enclosureName: row.enclosure?.name ?? null,
      previousEnclosureName: row.previous_enclosure?.name ?? null,
      carerName: row.carer?.name ?? null,
      notes: row.notes,
    })),
    immunizations: (immunizationsResult.data ?? []).map((row) => ({
      id: row.id,
      typeName: row.immunization_types?.name ?? null,
      dateAdministered: row.date_administered,
      administeredBy: row.administered_by,
      batchNumber: row.batch_number,
      notes: row.notes,
    })),
    appointments: (appointmentsResult.data ?? []).map((row) => ({
      id: row.id,
      appointmentDate: row.appointment_date,
      status: row.status,
      clinicName: row.clinics?.name ?? null,
      doctorName: row.doctor_name,
      reason: row.reason,
      notes: row.notes,
    })),
    prescriptions: (prescriptionsResult.data ?? []).map((row) => ({
      id: row.id,
      medicationName: row.medication?.name ?? null,
      dose:
        row.dose_quantity != null
          ? `${Number(row.dose_quantity)} ${row.medication?.dose_unit ?? ""}`.trim()
          : null,
      frequencyLabel: describeRxSchedule(ENGLISH_WORDS, row, row.start_date),
      startDate: row.start_date,
      endDate: row.end_date,
      notes: row.notes,
    })),
    diets: (dietsResult.data ?? []).map((row) => {
      const diet = recipes.get(row.diet_id);
      const factor = row.portion_factor ?? 1;
      // What goes in the bowl for this resident's size, one line per ingredient.
      const bowl = diet?.lines
        .map((line) => `${formatQuantity(lineAmount(line, residentRow.size) * factor)} ${line.servingUnit ?? line.unit} ${line.ingredient}`)
        .join(", ");
      return {
        id: row.id,
        dietTypeName: diet?.name ?? null,
        mealsPerDay: row.meals_per_day,
        dailyQuantity: bowl ? `${bowl} a day` : null,
        startDate: row.start_date,
        endDate: row.end_date,
        notes: row.notes,
      };
    }),
    weights: (weightsResult.data ?? []).map((row) => ({
      id: row.id,
      date: row.date,
      weightKg: row.weight_kg,
      notes: row.notes,
    })),
    procedures: procedureRows.map((row) => ({
      id: row.id,
      procedureType: row.procedure_types?.name ?? null,
      date: row.date,
      notes: row.notes,
      files: procedureFiles
        .filter((file) => file.owner_id === row.id)
        .map((file) => ({
          driveFileId: file.drive_file_id,
          fileName: file.file_name,
          relativePath: procedureRelativePath(file.sub_folder, file.file_name),
          category: null,
          dateTaken: file.date_taken,
          isProfilePhoto: false,
        })),
    })),
    bloodTests: bloodTestRows.map((row) => ({
      id: row.id,
      date: row.date,
      type: row.blood_test_types?.name ?? null,
      results: row.results,
      files: bloodTestFiles
        .filter((file) => file.owner_id === row.id)
        .map((file) => ({
          driveFileId: file.drive_file_id,
          fileName: file.file_name,
          relativePath: bloodTestRelativePath(row.date, file.file_name),
          category: null,
          dateTaken: file.date_taken,
          isProfilePhoto: false,
        })),
    })),
    photos: (photosResult.data ?? []).map((row) => ({
      driveFileId: row.drive_file_id,
      fileName: row.file_name,
      relativePath: row.adoption_update
        ? adoptionUpdatePhotoRelativePath(row.sub_folder, row.file_name)
        : photoRelativePath(row.sub_folder, row.date_taken, row.file_name),
      category: row.adoption_update ? null : row.sub_folder,
      dateTaken: row.date_taken,
      isProfilePhoto: row.drive_file_id === profilePhotoId,
      provenance: row.adoption_update ? provenanceText(row.adoption_update) : null,
    })),
    generatedAt: new Date().toISOString(),
  };
}
