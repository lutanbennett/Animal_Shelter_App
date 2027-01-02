import { notFound } from "next/navigation";
import { TextApprovalBar } from "@/components/TextApprovalBar";
import { can } from "@/lib/permissions/can";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import {
  loadAllProjectFolders,
  loadProjectChildren,
  loadProjectFolder,
  loadProjectFolderPath,
  loadProjectPhotos,
} from "@/lib/projects/queries";
import { noteShownFiles } from "@/lib/photos/check-once";
import { loadTranslations } from "@/lib/translations/queries";
import { FolderView, type ProjectOriginOption } from "./FolderView";
import { ProjectWebsitePanel } from "./ProjectWebsitePanel";

/**
 * /projects/[id] — one folder at any level of the tree: its breadcrumb,
 * the folders inside it, its photos and (below the category level) its
 * info card. The full folder list is loaded too, for the move picker;
 * it's a single small query at this shelter's scale.
 */
export default async function ProjectFolderPage(props: PageProps<"/projects/[id]">) {
  const { id } = await props.params;
  const { t } = await getT();
  const { supabase, perms } = await requirePermission("projects.folders", "read");

  const folder = await loadProjectFolder(supabase, id);
  if (!folder) notFound();

  const [path, children, photos, all] = await Promise.all([
    loadProjectFolderPath(supabase, id),
    loadProjectChildren(supabase, id),
    loadProjectPhotos(supabase, id),
    loadAllProjectFolders(supabase),
  ]);

  // Check once (#phstd t9): the photos were read by this login; public ones are taken out with one ask.
  await noteShownFiles(supabase, photos.photos.map((p) => p.drive_file_id));

  // The other-language story and captions (0056): the folder's own row
  // and one per photo, loaded together and split by table in the view.
  const [folderTranslations, photoTranslations] = await Promise.all([
    loadTranslations(supabase, "project_folders", [id], /* #intpl: the editor panel shows Thai until it can choose a language */ "th"),
    loadTranslations(supabase, "attachments", photos.photos.map((p) => p.id), /* #intpl: the editor panel shows Thai until it can choose a language */ "th"),
  ]);

  // The panel replaces the bar and the show-on-website tick for a project folder (a category is never public).
  const [{ data: textRow }, { data: waiting }, { data: originRows }] = await Promise.all([
    supabase
      .from("project_folders")
      .select("text_approval, origin_id")
      .eq("id", id)
      .maybeSingle<{ text_approval: string | null; origin_id: string | null }>(),
    supabase
      .from("attachments")
      .select("id")
      .eq("owner_type", "project")
      .eq("owner_id", id)
      .neq("media_kind", "video") // a video never reaches the website, so it neither blocks nor is approved from the panel (0680)
      .is("approved_at", null)
      .is("private_only_at", null)
      .returns<{ id: string }[]>(),
    // The origin picker (#prlnk t1): only the origins this login may read (group_origins' select policy, 0609).
    supabase.from("group_origins").select("id, name, archived_at").order("name").returns<ProjectOriginOption[]>(),
  ]);
  const waitingPhotoIds = (waiting ?? []).map((r) => r.id);
  const hasCover = !!folder.cover_attachment_id && !waitingPhotoIds.includes(folder.cover_attachment_id);

  const error = children.error ?? photos.error;

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      {error && (
        <p className="text-sm text-danger">
          {t.projects.couldntLoad}: {error}
        </p>
      )}
      {folder.parent_folder_id ? (
        <ProjectWebsitePanel
          folderId={folder.id}
          published={folder.is_public}
          hasCover={hasCover}
          waitingPhotoIds={waitingPhotoIds}
          textState={textRow?.text_approval ?? null}
          canApprovePhotos={can(perms, "photos.approve")}
          canApproveText={can(perms, "text.approve")}
          canPublish={can(perms, "projects.publish")}
        />
      ) : (
        <TextApprovalBar kind="project" id={folder.id} />
      )}
      <FolderView
        folder={folder}
        path={path}
        childFolders={children.folders}
        photos={photos.photos}
        allFolders={all}
        canWrite={can(perms, "projects.folders")}
        canPhotos={can(perms, "projects.photos")}
        canPublish={can(perms, "projects.publish")}
        canManageTranslations={can(perms, "translations.manage")}
        originId={textRow?.origin_id ?? null}
        origins={originRows ?? []}
        canOpenOrigin={can(perms, "reference.origins", "read")}
        translations={[...folderTranslations.values(), ...photoTranslations.values()]}
      />
    </main>
  );
}
