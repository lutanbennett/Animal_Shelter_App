"use client";


import { LabelInputs, OtherLanguages } from "@/components/LabelInputs";
import { labelValuesOf } from "@/lib/i18n/labels";
import { type Labels } from "@/lib/i18n/labels";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { useCallback, useRef, useState } from "react";
import { useWriteForm } from "@/lib/use-write-form";
import Link from "@/components/Link";
import { Check, ChevronRight, Image as ImageIcon, PawPrint } from "lucide-react";
import { updateResident } from "./actions";
import { driveImageUrl, isMedicalFolder } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { RESIDENT_SIZES, sizeLabel } from "@/lib/i18n/enum-labels";
import { BLOOD_TEST_INTERVALS } from "@/lib/residents/blood-test-interval";
import type { PhotoRow } from "@/components/PhotoGallery";
import { isVideoFile } from "@/lib/photos/is-video";
import { PickerImage } from "./PickerImage";
import { Sheet } from "@/app/admin/diets/Sheet";
import type { EnclosureOption, ZoneOption } from "@/lib/enclosures/options";
import {
  EnclosurePicker,
  capacityWarningLevel,
} from "@/components/EnclosurePicker";
import { CapacityWarningDialog } from "@/components/CapacityWarningDialog";
import {
  AdoptionProfileFields,
  type AdoptionProfile,
} from "@/components/AdoptionProfileFields";
import { MicrochipFields } from "@/components/MicrochipFields";
import { todayIso } from "@/lib/format";
import { HOOK_LINE_MAX, IDEAL_HOME_MAX } from "@/lib/residents/adoption-profile";
import { textareaClass } from "@/components/textareaClass";
import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { DateInput } from "@/components/DateInput";

export type HousingState = {
  /** Current enclosure (physical or Lifecycle pseudo-enclosure), if any. */
  enclosureId: string | null;
  enclosureName: string | null;
  zoneName: string | null;
  isDeceased: boolean;
  /** In the Hospital pseudo-enclosure — moves are recorded as a return instead. */
  isHospitalised: boolean;
  /** Fostered or adopted — the way back into an enclosure is a return to shelter. */
  isWithCarer: boolean;
};

export type EditableResident = {
  id: string;
  name: string;
  resident_code: string;
  thai_name: string | null;
  other_names: string | null;
  species: string | null;
  breed: string | null;
  labels: Labels;
  sex: string | null;
  size: string | null;
  estimated_age_years: number | null;
  age_estimated_on: string | null;
  blood_test_interval_months: number;
  microchip_number: string | null;
  microchip_implanted_on: string | null;
  bio: string | null;
  temperament_notes: string | null;
  past_story_notes: string | null;
  behaviour_notes: string | null;
  hook_line: string | null;
  ideal_home: string | null;
  profile_photo_drive_file_id: string | null;
  ready_for_adoption: boolean;
  is_public_visible: boolean;
} & AdoptionProfile;

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export function EditResidentForm({
  resident,
  photos,
  housing,
  canReturnFromHospital = false,
  canReturnFromCarer = false,
  zones,
  enclosures,
  ageNow,
  canTagNotes = false,
  canTagMoveNotes = false,
  canMove = false,
  websitePanel,
  listedByAppeal = false,
  noteTags = { temperament_notes: [], past_story_notes: [], behaviour_notes: [] },
}: {
  resident: EditableResident;
  photos: PhotoRow[];
  housing: HousingState;
  /** Card-derived: the return pages ask placement.hospital / placement.rehome. Default false. */
  canReturnFromHospital?: boolean;
  canReturnFromCarer?: boolean;
  /** Card-derived: the save asks resident.record, and so does tagging in these notes. Default false. */
  canTagNotes?: boolean;
  /** canTagNote(perms, ["placement.move"]): the move asks placement.move. Default false. */
  canTagMoveNotes?: boolean;
  /** can(perms, "placement.move"), the activity the move asks: draws the location's Change button. Default false. */
  canMove?: boolean;
  /** The website box with its approvals: drawn once Ready for adoption is ticked, or a fundraiser lists the resident (#pgfx2 t5). */
  websitePanel?: React.ReactNode;
  listedByAppeal?: boolean;
  /** The residents already tagged in each note, so editing keeps their links. */
  noteTags?: Record<"temperament_notes" | "past_story_notes" | "behaviour_notes", NoteTag[]>;
  zones: ZoneOption[];
  enclosures: EnclosureOption[];
  /** Current computed age (server-side, so it matches what the hub shows). */
  ageNow: number | null;
}) {
  const [state, submit, pending] = useWriteForm(
    updateResident.bind(null, resident.id),
    undefined,
  );
  const { t } = useI18n();
  // A video is never a profile picture, so it is not offered.
  const pictures = photos.filter((photo) => !isVideoFile(photo));
  const [profilePhotoId, setProfilePhotoId] = useState(
    resident.profile_photo_drive_file_id ?? "",
  );
  const [choosing, setChoosing] = useState(false);
  const closeChooser = useCallback(() => setChoosing(false), []);

  // Pre-select the current enclosure so saving without touching this
  // section records no move. A Lifecycle pseudo-enclosure isn't in the
  // picker, so it starts blank — blank means "leave housing alone".
  const currentPhysicalId = enclosures.some((e) => e.id === housing.enclosureId)
    ? housing.enclosureId!
    : "";
  const [enclosureId, setEnclosureId] = useState(currentPhysicalId);
  const [warningFor, setWarningFor] = useState<EnclosureOption | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Set once the capacity warning has been accepted so the re-submit goes through.
  const confirmedRef = useRef(false);

  const moveTarget =
    enclosureId && enclosureId !== housing.enclosureId
      ? (enclosures.find((e) => e.id === enclosureId) ?? null)
      : null;
  const currentLocation = [housing.enclosureName, housing.zoneName]
    .filter(Boolean)
    .join(" · ");

  const [ready, setReady] = useState(resident.ready_for_adoption);
  const [changingPlace, setChangingPlace] = useState(false);
  const formId = "resident-edit";

  // Field labels are shared with the intake form so the two stay worded alike.
  const f = t.residents.new.fields;
  const h = t.residents.edit.housing;

  return (
    <>
    {/* The tick sits above the website box but belongs to the form below (form=), so it is saved with it (#pgfx2 t5). */}
    {!housing.isDeceased && (
      <label className="flex min-h-11 max-w-3xl items-center gap-3 rounded border border-border bg-surface p-4 text-base font-medium text-foreground">
        <input
          type="checkbox"
          name="readyForAdoption"
          form={formId}
          checked={ready}
          onChange={(e) => setReady(e.target.checked)}
          className="h-5 w-5 accent-primary"
        />
        {f.readyForAdoption}
      </label>
    )}
    {!housing.isDeceased && (ready || listedByAppeal) && websitePanel}
    <form
      id={formId}
      ref={formRef}
      onSubmit={(e) => {
        if (confirmedRef.current) {
          confirmedRef.current = false;
          submit(e);
          return;
        }
        if (moveTarget && capacityWarningLevel(moveTarget)) {
          e.preventDefault();
          setWarningFor(moveTarget);
        } else {
          submit(e);
        }
      }}
      className="flex max-w-4xl flex-col gap-8"
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="text-base font-semibold text-foreground">
          {t.residents.edit.sections.photo}
        </legend>
        <input type="hidden" name="profilePhotoDriveFileId" value={profilePhotoId} />
        {pictures.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
            {t.residents.edit.photo.noPhotos}{" "}
            <Link
              href={`/residents/${resident.id}/photos`}
              className="font-medium text-primary hover:underline"
            >
              {t.residents.edit.photo.uploadLink}
            </Link>
          </p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-hover">
                {profilePhotoId ? (
                  <PickerImage
                    key={profilePhotoId}
                    src={driveImageUrl(profilePhotoId, 400)}
                    alt={t.residents.edit.sections.photo}
                    failedText={t.residents.edit.photo.loadFailed}
                  />
                ) : (
                  <PawPrint aria-hidden="true" className="h-8 w-8 text-muted" />
                )}
              </div>
              <div className="flex flex-col items-start gap-2">
                <ActionButton icon={ImageIcon} aria-haspopup="dialog" onClick={() => setChoosing(true)}>
                  {profilePhotoId ? t.residents.edit.photo.change : t.residents.edit.photo.choose}
                </ActionButton>
                {profilePhotoId !== (resident.profile_photo_drive_file_id ?? "") && (
                  <p role="status" className="text-sm text-muted">{t.residents.edit.photo.saveToKeep}</p>
                )}
              </div>
            </div>
            {/* The pictures are only asked for once this opens: Lutan, 2026-12-30, they pushed the form off the screen. */}
            <Sheet open={choosing} wide title={t.residents.edit.photo.choose} onClose={closeChooser}>
              <p className="text-sm text-muted">{t.residents.edit.photo.hint}</p>
              {pictures.some((photo) => isMedicalFolder(photo.sub_folder)) && (
                <p className="text-xs text-muted">{t.photos.medicalNotProfile}</p>
              )}
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {pictures.map((photo) => {
                  const isSelected = photo.drive_file_id === profilePhotoId;
                  const label = photo.file_name ?? t.photos.photoFallback;
                  // Never on the website, so never offered (the action refuses it too).
                  const isMedical = isMedicalFolder(photo.sub_folder) && !isSelected;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      disabled={isMedical}
                      title={isMedical ? t.photos.medicalNotProfile : undefined}
                      onClick={() => {
                        setProfilePhotoId(photo.drive_file_id);
                        setChoosing(false);
                      }}
                      aria-pressed={isSelected}
                      aria-label={t.residents.edit.photo.selectAriaLabel(label)}
                      className={`group relative aspect-square overflow-hidden rounded-lg border bg-surface-hover ${
                        isSelected
                          ? "border-primary ring-2 ring-primary/50"
                          : isMedical
                            ? "cursor-not-allowed border-border opacity-50"
                            : "border-border hover:border-primary/60"
                      }`}
                    >
                      <PickerImage
                        key={photo.drive_file_id}
                        src={driveImageUrl(photo.drive_file_id, 400)}
                        alt={label}
                        failedText={t.residents.edit.photo.loadFailed}
                      />
                      {isSelected && (
                        <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                          <Check aria-hidden="true" className="h-3 w-3" />
                          {t.residents.edit.photo.selected}
                        </span>
                      )}
                      {isMedical && (
                        <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1.5 py-1 text-[10px] text-white">
                          {t.photos.medicalTile}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Sheet>
          </>
        )}
      </fieldset>

      {/* Identity, housing and adoption are closed after death (0026,
          0052); only the photo and bio sections remain. */}
      {!housing.isDeceased && (
        <>
        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-semibold text-foreground">
            {t.residents.edit.sections.identity}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="name" className="text-sm font-medium text-muted">
                {f.name} <span className="text-danger">*</span>
              </label>
              <input
                id="name"
                name="name"
                required
                defaultValue={resident.name}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="thaiName" className="text-sm font-medium text-muted">
                {f.thaiName}
              </label>
              <input
                id="thaiName"
                name="thaiName"
                defaultValue={resident.thai_name ?? ""}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="otherNames" className="text-sm font-medium text-muted">
                {f.otherNames}
              </label>
              <input
                id="otherNames"
                name="otherNames"
                defaultValue={resident.other_names ?? ""}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="species" className="text-sm font-medium text-muted">
                {f.species}
              </label>
              <select
                id="species"
                name="species"
                defaultValue={resident.species ?? ""}
                className={inputClass}
              >
                <option value="">{f.selectSpecies}</option>
                <option value="Dog">{t.enums.species.Dog}</option>
                <option value="Cat">{t.enums.species.Cat}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="breed" className="text-sm font-medium text-muted">
                {f.breed}
              </label>
              <input
                id="breed"
                name="breed"
                defaultValue={resident.breed ?? ""}
                className={inputClass}
              />
            </div>
            <OtherLanguages filled={Object.values(labelValuesOf(resident.labels, "breed")).some(Boolean)}>
              <LabelInputs column="breed" label={f.breed} idPrefix="edit" defaultValues={labelValuesOf(resident.labels, "breed")} className={inputClass} />
            </OtherLanguages>
            <div className="flex flex-col gap-1">
              <label htmlFor="sex" className="text-sm font-medium text-muted">
                {f.sex}
              </label>
              <select
                id="sex"
                name="sex"
                defaultValue={resident.sex ?? ""}
                className={inputClass}
              >
                <option value="">{f.sexUnknown}</option>
                <option value="Male">{t.enums.sex.Male}</option>
                <option value="Female">{t.enums.sex.Female}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="size" className="text-sm font-medium text-muted">
                {t.residents.new.fields.size} <span className="text-danger">*</span>
              </label>
              <select
                id="size"
                name="size"
                required
                defaultValue={resident.size ?? ""}
                className={inputClass}
              >
                <option value="">{t.residents.new.fields.selectSize}</option>
                {RESIDENT_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {sizeLabel(t, size)}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted">{t.residents.edit.fields.sizeHint}</p>
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="estimatedAgeYears"
                className="text-sm font-medium text-muted"
              >
                {t.residents.edit.fields.estimatedAgeNow}
              </label>
              {/* Pre-filled with the age as it reads today, not the number
                  typed at intake — so "about 5" typed here shows as ~5. */}
              <input
                id="estimatedAgeYears"
                name="estimatedAgeYears"
                type="number"
                min={0}
                step="0.5"
                defaultValue={ageNow ?? ""}
                placeholder={f.estimatedAgeHint}
                className={inputClass}
              />
              <span className="text-xs text-muted">
                {t.residents.edit.fields.estimatedAgeNowHint}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="bloodTestIntervalMonths" className="text-sm font-medium text-muted">
                {t.residents.new.fields.bloodTestInterval}
              </label>
              <select
                id="bloodTestIntervalMonths"
                name="bloodTestIntervalMonths"
                defaultValue={resident.blood_test_interval_months}
                className={inputClass}
              >
                {BLOOD_TEST_INTERVALS.map((months) => (
                  <option key={months} value={months}>
                    {t.residents.new.fields.bloodTestEveryMonths(months)}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted">{t.residents.new.fields.bloodTestIntervalHint}</p>
            </div>
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="text-base font-semibold text-foreground">
            {t.residents.edit.sections.housing}
          </legend>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-foreground">
              {currentLocation ? h.current(currentLocation) : h.currentUnassigned}
            </p>
            {canMove && !housing.isDeceased && !housing.isHospitalised && !housing.isWithCarer && !changingPlace && (
              <ActionButton icon={ACTION_ICONS.edit} aria-expanded={false} onClick={() => setChangingPlace(true)}>
                {h.change}
              </ActionButton>
            )}
          </div>
          {housing.isDeceased ? (
            <p className="text-sm text-muted">{t.residents.move.errors.deceased}</p>
          ) : housing.isHospitalised ? (
            <p className="text-sm text-muted">
              {t.residents.move.errors.inHospital}{" "}
              {canReturnFromHospital && (
                <Link
                  href={`/residents/${resident.id}/hospital/return`}
                  className="font-medium text-primary hover:underline"
                >
                  {h.inHospital}
                </Link>
              )}
            </p>
          ) : housing.isWithCarer ? (
            <p className="text-sm text-muted">
              {t.residents.move.errors.withCarer}{" "}
              {canReturnFromCarer && (
                <Link
                  href={`/residents/${resident.id}/rehome/return`}
                  className="font-medium text-primary hover:underline"
                >
                  {h.withCarer}
                </Link>
              )}
            </p>
          ) : !changingPlace ? null : (
            <>
              <p className="text-sm text-muted">{h.hint}</p>
              <EnclosurePicker
                zones={zones}
                enclosures={enclosures}
                value={enclosureId}
                onChange={(id) => {
                  setEnclosureId(id);
                  confirmedRef.current = false;
                }}
                currentEnclosureId={housing.enclosureId}
                idPrefix="edit"
              />
              {moveTarget ? (
                <div className="flex flex-col gap-4 rounded-lg border border-primary/40 bg-primary/10 p-4">
                  <p className="text-sm font-medium text-primary">
                    {h.movingTo(moveTarget.name)}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="moveDate"
                        className="text-sm font-medium text-muted"
                      >
                        {t.residents.move.fields.moveDate}{" "}
                        <span className="text-danger">*</span>
                      </label>
                      <DateInput
                        id="moveDate"
                        name="moveDate"
                        required
                        max={todayIso()}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="moveNotes"
                      className="text-sm font-medium text-muted"
                    >
                      {t.common.notes}
                    </label>
                    <TagNoteField
                      id="moveNotes"
                      name="moveNotes"
                      rows={2}
                      placeholder={t.residents.move.fields.notesPlaceholder}
                      className={textareaClass}
                      canTag={canTagMoveNotes}
                      initialTags={[]}
                      selfId={resident.id}
                    />
                  </div>
                </div>
              ) : (
                !enclosureId &&
                currentPhysicalId && (
                  <p className="text-xs text-muted">{h.keep}</p>
                )
              )}
            </>
          )}
        </fieldset>

        <FoldedSection title={t.residents.edit.sections.flags}>
          <p className="text-sm text-muted">{t.residents.new.adoptionHint}</p>
          <AdoptionProfileFields value={resident} idPrefix="edit-" withThai />
          <MicrochipFields
            number={resident.microchip_number}
            implantedOn={resident.microchip_implanted_on}
            idPrefix="edit-"
          />
          {/* The resident page's own prose (0094). maxLength is the limit
              for typing; the action re-checks it for pasted text. */}
          <div className="flex flex-col gap-1">
            <label htmlFor="hookLine" className="text-sm font-medium text-muted">
              {t.residents.edit.fields.hookLine}
            </label>
            <input
              id="hookLine"
              name="hookLine"
              type="text"
              maxLength={HOOK_LINE_MAX}
              defaultValue={resident.hook_line ?? ""}
              aria-describedby="hookLine-hint"
              className={inputClass}
            />
            <p id="hookLine-hint" className="text-xs text-muted">
              {t.residents.edit.fields.hookLineHint(HOOK_LINE_MAX)}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="idealHome" className="text-sm font-medium text-muted">
              {t.residents.edit.fields.idealHome}
            </label>
            <textarea
              id="idealHome"
              name="idealHome"
              rows={3}
              maxLength={IDEAL_HOME_MAX}
              defaultValue={resident.ideal_home ?? ""}
              aria-describedby="idealHome-hint"
              className={textareaClass}
            />
            <p id="idealHome-hint" className="text-xs text-muted">
              {t.residents.edit.fields.idealHomeHint(IDEAL_HOME_MAX)}
            </p>
          </div>
        </FoldedSection>
        </>
      )}

      <FoldedSection title={t.residents.edit.sections.bio}>
        <div className="flex flex-col gap-1">
          <label htmlFor="bio" className="text-sm font-medium text-muted">
            {f.bio}
          </label>
          <textarea
            id="bio"
            name="bio"
            rows={4}
            defaultValue={resident.bio ?? ""}
            className={textareaClass}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="temperamentNotes"
              className="text-sm font-medium text-muted"
            >
              {f.temperament}
            </label>
            <TagNoteField
              id="temperamentNotes"
              name="temperamentNotes"
              rows={3}
              defaultValue={resident.temperament_notes ?? ""}
              className={textareaClass}
              canTag={canTagNotes}
              initialTags={noteTags.temperament_notes}
              selfId={resident.id}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor="pastStoryNotes"
              className="text-sm font-medium text-muted"
            >
              {f.pastStory}
            </label>
            <TagNoteField
              id="pastStoryNotes"
              name="pastStoryNotes"
              rows={3}
              defaultValue={resident.past_story_notes ?? ""}
              className={textareaClass}
              canTag={canTagNotes}
              initialTags={noteTags.past_story_notes}
              selfId={resident.id}
            />
          </div>
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label
              htmlFor="behaviourNotes"
              className="text-sm font-medium text-muted"
            >
              {f.behaviourNotes}
            </label>
            <TagNoteField
              id="behaviourNotes"
              name="behaviourNotes"
              rows={3}
              defaultValue={resident.behaviour_notes ?? ""}
              className={textareaClass}
              canTag={canTagNotes}
              initialTags={noteTags.behaviour_notes}
              selfId={resident.id}
            />
          </div>
        </div>
      </FoldedSection>

      {/* Pinned to the bottom of the screen (#pgfx2 t4). */}
      <div className="sticky bottom-0 z-10 -mx-6 flex flex-col gap-2 border-t border-border bg-background px-6 py-3">
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <div className="flex items-center gap-3">
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? t.residents.edit.saving : t.common.saveChanges}
        </ActionButton>
        <Link
          href={`/residents/${resident.id}`}
          className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0 md:pointer-coarse:min-h-11"
        >
          {t.common.cancel}
        </Link>
      </div>
      </div>
    </form>

    <CapacityWarningDialog
      enclosure={warningFor}
      pending={pending}
      onCancel={() => setWarningFor(null)}
      onConfirm={() => {
        setWarningFor(null);
        confirmedRef.current = true;
        formRef.current?.requestSubmit();
      }}
    />
    </>
  );
}

/** A section that starts shut; its fields stay in the form, so saving keeps them (#pgfx2 t2). */
function FoldedSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group rounded border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-base font-semibold text-foreground">
        <ChevronRight aria-hidden="true" className="h-4 w-4 transition-transform group-open:rotate-90" />
        {title}
      </summary>
      <div className="flex flex-col gap-4 p-3">{children}</div>
    </details>
  );
}
