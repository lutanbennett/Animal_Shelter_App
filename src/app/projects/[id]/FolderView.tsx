"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { labelIn, labelValuesOf } from "@/lib/i18n/labels";
import { LabelInputs } from "@/components/LabelInputs";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CalendarDays,
  ChevronRight,
  Folder,
  FolderInput,
  Globe,
  Lock,
  MapPin,
} from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import type { ActionResult } from "@/lib/action-result";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { TranslationPanel } from "@/components/TranslationPanel";
import { localizedFromRow } from "@/lib/translations/localize";
import type { TranslationRow } from "@/lib/translations/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { projectCategoryLabel } from "@/lib/i18n/enum-labels";
import { formatDate, formatProjectDate } from "@/lib/format";
import type { ProjectFolder, ProjectFolderPath, ProjectPhoto } from "@/lib/projects/queries";
import {
  deleteProjectFolder,
  renameProjectFolder,
  updateProjectFolderInfo,
} from "../actions";
import { FolderGrid, folderDisplayName } from "../FolderGrid";
import { MoveFolderDialog } from "./MoveFolderDialog";
import { PhotoSection } from "./PhotoSection";
import { ProjectDateInput } from "../ProjectDateInput";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

function Breadcrumb({ path }: { path: ProjectFolderPath }) {
  const { t, locale } = useI18n();
  const crumbs = path.slice(0, -1);
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted">
      <Link href="/projects" className="hover:text-foreground hover:underline">
        {t.projects.root}
      </Link>
      {crumbs.map((crumb, i) => (
        <span key={crumb.id} className="flex items-center gap-1">
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
          <Link href={`/projects/${crumb.id}`} className="hover:text-foreground hover:underline">
            {i === 0
              ? projectCategoryLabel(t, crumb.name)
              : folderDisplayName(crumb, locale, t)}
          </Link>
        </span>
      ))}
    </nav>
  );
}

export function FolderView({
  folder,
  path,
  childFolders,
  photos,
  allFolders,
  canWrite,
  canPhotos,
  canPublish,
  canManageTranslations,
  translations,
  originId,
  origins,
  canOpenOrigin,
}: {
  folder: ProjectFolder;
  path: ProjectFolderPath;
  childFolders: ProjectFolder[];
  photos: ProjectPhoto[];
  allFolders: ProjectFolder[];
  canWrite: boolean;
  /** projects.photos: add, remove and caption project photos. */
  canPhotos: boolean;
  /** projects.publish: the show-on-website switch and checkbox. */
  canPublish: boolean;
  /** Admin/management: may write and approve the other-language text. */
  canManageTranslations: boolean;
  /** The folder's story row and the photos' caption rows (0056). */
  translations: TranslationRow[];
  /** The origin this project belongs to (0691), and the origins the login may read, for the picker. */
  originId: string | null;
  origins: ProjectOriginOption[];
  /** reference.origins read: may the login open /admin/origins/[id]? The link to the origin is drawn only then (#prlnk t2). */
  canOpenOrigin: boolean;
}) {
  const { t, locale } = useI18n();
  const f = t.projects.folders;
  const info = t.projects.info;
  const router = useRouter();
  const move = useMoveAfterSave();
  const [isPending, startTransition] = useTransition();
  // One per action: an id kept from an unknown rename sent to another action is refused by claim_write_request().
  const saveRename = useWriteCall();
  const saveInfo = useWriteCall();
  const saveDelete = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [driveWarning, setDriveWarning] = useState<string | null>(null);
  // The switch's answer, shown at once; the server's copy catches up on refresh.
  const [publicOverride, setPublicOverride] = useState<{ from: boolean; to: boolean } | null>(null);
  const [mode, setMode] = useState<"view" | "rename" | "info">("view");
  const [moveOpen, setMoveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const isCategory = !folder.parent_folder_id;
  const parent = path.length >= 2 ? path[path.length - 2] : null;
  const displayName = folderDisplayName(folder, locale, t);
  // The story in the reader's language when an approved translation
  // exists in it, else as written; the panel below it carries the rest.
  const summaryTranslation =
    translations.find((row) => row.table_name === "project_folders" && row.row_id === folder.id) ?? null;
  const summary = localizedFromRow(locale, folder.summary, summaryTranslation) || null;
  const isPublic =
    publicOverride && publicOverride.from === folder.is_public ? publicOverride.to : folder.is_public;
  const isEmpty = folder.child_count === 0 && folder.photo_count === 0;

  function run(action: () => Promise<ActionResult<{ driveWarning?: string | null; folderId?: string }>>, after?: (folderId?: string) => void) {
    setError(null);
    setDriveWarning(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setPublicOverride(null);
        setError(result.error);
        return;
      }
      if (result.driveWarning) setDriveWarning(result.driveWarning);
      after?.(result.folderId);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb path={path} />

      <header className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
        {mode === "rename" ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              run(() => saveRename((requestId) => renameProjectFolder(folder.id, formData, requestId)), () => setMode("view"));
            }}
          >
            <h2 className="text-sm font-medium text-muted">{f.renameTitle}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                {f.nameLabel}
                <input name="name" defaultValue={folder.name} required autoFocus maxLength={120} className={inputClass} />
              </label>
              <LabelInputs column="name" label={f.nameLabel} idPrefix="folder-name" defaultValues={labelValuesOf(folder.labels, "name")} className={inputClass} />
            </div>
            <div className="flex justify-end gap-2">
              <ActionButton icon={ACTION_ICONS.clear} onClick={() => setMode("view")} disabled={isPending}>
                {t.common.cancel}
              </ActionButton>
              <ActionButton type="submit" icon={ACTION_ICONS.save} variant="primary" disabled={isPending}>
                {isPending ? t.common.saving : t.common.save}
              </ActionButton>
            </div>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Folder aria-hidden="true" className="h-8 w-8 shrink-0 text-primary" />
                <div className="flex min-w-0 flex-col">
                  <h1 className="truncate text-2xl font-semibold text-foreground">{displayName}</h1>
                  {!isCategory && labelIn(folder.labels, "name", "th") && (
                    <span className="truncate text-sm text-muted">
                      {locale === "th" ? folder.name : labelIn(folder.labels, "name", "th")}
                    </span>
                  )}
                </div>
              </div>

              {canWrite && !isCategory && (
                <div className="flex flex-wrap gap-2">
                  <ActionButton icon={ACTION_ICONS.edit} onClick={() => setMode("rename")} disabled={isPending}>
                    {f.rename}
                  </ActionButton>
                  <ActionButton icon={FolderInput} onClick={() => setMoveOpen(true)} disabled={isPending}>
                    {f.move}
                  </ActionButton>
                  <ActionButton
                    icon={ACTION_ICONS.delete}
                    variant="danger"
                    onClick={() => setDeleteOpen(true)}
                    disabled={isPending || !isEmpty}
                    title={isEmpty ? undefined : f.deleteHint}
                  >
                    {f.deleteFolder}
                  </ActionButton>
                </div>
              )}
            </div>

            {!isCategory && (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                <span className="flex items-center gap-1">
                  <CalendarDays aria-hidden="true" className="h-4 w-4" />
                  {folder.project_date ? formatProjectDate(folder.project_date, folder.project_date_precision, locale) : info.noDate}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin aria-hidden="true" className="h-4 w-4" />
                  {folder.location ?? info.noLocation}
                </span>
                {canOpenOrigin && originId && origins.some((o) => o.id === originId) && (
                  <Link href={`/admin/origins/${originId}`} className="text-primary hover:underline">
                    {info.origin}: {origins.find((o) => o.id === originId)?.name}
                  </Link>
                )}
                <span className={`flex items-center gap-1 ${isPublic ? "text-success" : ""}`}>
                  {isPublic ? (
                    <Globe aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Lock aria-hidden="true" className="h-4 w-4" />
                  )}
                  {isPublic ? info.isPublic : info.isPrivate}
                </span>
              </p>
            )}
            {isCategory && canWrite && <p className="text-xs text-muted">{f.categoryLocked}</p>}
          </>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}
        {driveWarning && <p className="text-xs text-primary">{info.driveWarning(driveWarning)}</p>}
      </header>

      <div className={`grid gap-6 ${isCategory ? "" : "lg:grid-cols-[2fr_1fr]"}`}>
        <div className="flex flex-col gap-6">
          <FolderGrid
            folders={childFolders}
            parentId={folder.id}
            canWrite={canWrite}
            empty={isCategory ? f.emptyCategory : f.empty}
          />
          {!isCategory && (
            <PhotoSection
              folder={folder}
              photos={photos}
              canWrite={canWrite}
              canPhotos={canPhotos}
              canManageTranslations={canManageTranslations}
              translations={translations.filter((row) => row.table_name === "attachments")}
            />
          )}
        </div>

        {!isCategory && (
          <aside className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-muted">{info.heading}</h3>
                {canWrite && mode !== "info" && (
                  <ActionButton icon={ACTION_ICONS.edit} compact onClick={() => setMode("info")}>
                    {info.edit}
                  </ActionButton>
                )}
              </div>

              {mode === "info" ? (
                <form
                  className="flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    run(() => saveInfo((requestId) => updateProjectFolderInfo(folder.id, formData, requestId)), () => setMode("view"));
                  }}
                >
                  <LabelInputs column="name" label={f.nameLabel} idPrefix="folder-info-name" defaultValues={labelValuesOf(folder.labels, "name")} className={inputClass} />
                  <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                    {info.summary}
                    <textarea name="summary" defaultValue={folder.summary ?? ""} rows={5} className={inputClass} />
                    <span className="font-normal">{info.summaryHint}</span>
                  </label>
                  <ProjectDateInput defaultDate={folder.project_date} defaultPrecision={folder.project_date_precision} className={inputClass} />
                  <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                    {info.location}
                    <input name="location" defaultValue={folder.location ?? ""} maxLength={200} className={inputClass} />
                  </label>
                  {(!originId || origins.some((o) => o.id === originId)) && (
                    <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                      <input type="hidden" name="originField" value="1" />
                      {info.origin}
                      <select name="originId" defaultValue={originId ?? ""} className={inputClass}>
                        <option value="">{info.noOrigin}</option>
                        {origins
                          .filter((o) => !o.archived_at || o.id === originId)
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </select>
                      <span className="font-normal">{info.originHint}</span>
                    </label>
                  )}
                  {canPublish && <label className="flex items-start gap-2 text-sm text-foreground">
                    <input type="checkbox" name="isPublic" defaultChecked={folder.is_public} className="mt-1 h-4 w-4 accent-primary" />
                    <span className="flex flex-col">
                      {info.showOnWebsite}
                      <span className="text-xs text-muted">{info.showOnWebsiteHint}</span>
                    </span>
                  </label>}
                  <div className="flex justify-end gap-2">
                    <ActionButton icon={ACTION_ICONS.clear} onClick={() => setMode("view")} disabled={isPending}>
                      {t.common.cancel}
                    </ActionButton>
                    <ActionButton type="submit" icon={ACTION_ICONS.save} variant="primary" disabled={isPending}>
                      {isPending ? t.common.saving : t.common.save}
                    </ActionButton>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-col gap-0.5 text-sm">
                    <span className="text-xs font-medium text-muted">{info.thaiTitle}</span>
                    {labelIn(folder.labels, "name", "th") ? (
                      <span className="text-foreground">{labelIn(folder.labels, "name", "th")}</span>
                    ) : (
                      <span className="text-muted">{info.noThaiTitle}</span>
                    )}
                    {!labelIn(folder.labels, "name", "th") && folder.is_public && (
                      <span className="text-xs text-primary">{info.thaiFallbackNote}</span>
                    )}
                  </div>
                  {summary ? (
                    <p className="whitespace-pre-line text-sm text-foreground">{summary}</p>
                  ) : (
                    <p className="text-sm text-muted">{info.noSummary}</p>
                  )}
                  {summaryTranslation && canManageTranslations && (
                    <TranslationPanel
                      key={summaryTranslation.id + summaryTranslation.updated_at}
                      row={summaryTranslation}
                      canManage={canManageTranslations}
                    />
                  )}
                  <p className="text-xs text-muted">
                    {info.created(formatDate(folder.created_at, locale))}
                    {folder.updated_at !== folder.created_at &&
                      ` · ${info.updated(formatDate(folder.updated_at, locale))}`}
                  </p>
                </>
              )}
            </div>

            {parent && (
              <Link href={`/projects/${parent.id}`} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-foreground md:min-h-0">
                {t.projects.backToParent(folderDisplayName(parent, locale, t))}
              </Link>
            )}
          </aside>
        )}
      </div>

      <MoveFolderDialog
        open={moveOpen}
        folder={folder}
        allFolders={allFolders}
        onClose={() => setMoveOpen(false)}
        onMoved={(warning) => {
          setMoveOpen(false);
          setDriveWarning(warning);
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={f.deleteFolder}
        body={f.deleteConfirm(folder.name)}
        confirmLabel={t.common.delete}
        pending={isPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() =>
          run(
            () => saveDelete((requestId) => deleteProjectFolder(folder.id, requestId)),
            (parentId) => {
              setDeleteOpen(false);
              move.push(parentId ? `/projects/${parentId}` : "/projects");
            },
          )
        }
      />
    </div>
  );
}

/** One origin the login may read, for the project's origin picker (#prlnk t1, 0691). */
export type ProjectOriginOption = { id: string; name: string; archived_at: string | null };
