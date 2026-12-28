import type { Labels } from "@/lib/i18n/labels";

/** What vet_patients() and vet_patient_history() return (0652). Only these columns leave the database for a vet. */
export type VetPatient = {
  id: string;
  resident_code: string;
  name: string;
  thai_name: string | null;
  other_names: string | null;
  species: string | null;
  breed: string | null;
  sex: string | null;
  estimated_age_years: number | null;
  size: string | null;
  colour: string | null;
  microchip_number: string | null;
  is_desexed: boolean | null;
  profile_photo_drive_file_id: string | null;
  temperament_notes: string | null;
  behaviour_notes: string | null;
  clinics: { id: string; name: string }[];
};

type Row = { id: string; date: string | null; notes?: string | null };

export type VetHistory = {
  visits: (Row & { status: string; reason: string | null; doctor: string | null; clinic: string | null })[];
  procedures: (Row & { type: string | null; type_labels: Labels })[];
  blood_tests: (Row & { type: string | null; type_labels: Labels; results: string | null })[];
  prescriptions: {
    id: string;
    medication: string | null;
    medication_labels: Labels;
    dose: number | null;
    unit: string | null;
    start: string | null;
    end: string | null;
    notes: string | null;
  }[];
  vaccinations: (Row & { type: string | null; type_labels: Labels })[];
  weights: (Row & { kg: number })[];
  diets: { id: string; diet: string | null; diet_labels: Labels; start: string | null; end: string | null; notes: string | null }[];
  files: { id: string; drive_file_id: string; file_name: string | null; kind: string; uploaded_at: string; media_kind: string | null }[];
};
