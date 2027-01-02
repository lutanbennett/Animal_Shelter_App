import { noteShownFiles } from "@/lib/photos/check-once";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { requirePermission } from "@/lib/permissions/require";
import { can } from "@/lib/permissions/can";
import { ArchiveButton } from "./ArchiveButton";
import { OriginForm, type WebsiteStory } from "./OriginForm";
import { OriginMedia, type OriginMediaItem } from "./OriginMedia";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One origin: name, date and story, and its photos and videos (0609, #ostry t2 + t4). Controls follow reference.origins Edit. */
export default async function OriginPage({ params }: { params: Promise<{ id: string }> }) {
  const { perms } = await requirePermission("reference.origins", "read");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { t } = await getT();
  const o = t.admin.origins;

  const supabase = await createClient();
  const { data: origin } = await supabase
    .from("group_origins")
    .select("id, name, date, notes, archived_at, website_story, website_story_text, website_story_public, text_approval")
    .eq("id", id)
    .maybeSingle<{
      id: string; name: string; date: string | null; notes: string | null; archived_at: string | null;
      website_story: WebsiteStory; website_story_text: string | null; website_story_public: string | null; text_approval: string | null;
    }>();
  if (!origin) notFound();
  const { data: media } = await supabase
    .from("attachments")
    .select("id, drive_file_id, file_name, media_kind, approval")
    .eq("owner_type", "group_origin")
    .eq("owner_id", id)
    .order("uploaded_at")
    .returns<OriginMediaItem[]>();

  await noteShownFiles(supabase, (media ?? []).map((m) => m.drive_file_id));
  const canEdit = can(perms, "reference.origins");
  // The projects that name this origin (0691, #prlnk t2), listed only for a login that may open a project (projects.folders read).
  const canOpenProjects = can(perms, "projects.folders", "read");
  const { data: projects } = canOpenProjects
    ? await supabase.from("project_folders").select("id, name").eq("origin_id", id).order("name").returns<{ id: string; name: string }[]>()
    : { data: [] as { id: string; name: string }[] };
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <Link href="/admin/origins" className="text-sm text-primary hover:underline">{o.back}</Link>
        <h1 className="text-2xl font-semibold text-foreground">{origin.name}</h1>
        {origin.archived_at && <p className="text-sm text-muted">{o.archivedOn(origin.archived_at.slice(0, 10))}</p>}
      </div>
      {canEdit && <ArchiveButton id={id} archived={!!origin.archived_at} />}
      <OriginForm origin={origin} canEdit={canEdit} />
      <OriginMedia originId={id} items={media ?? []} canEdit={canEdit} />
      {canOpenProjects && (projects ?? []).length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-foreground">{o.projects}</h2>
          <ul className="flex flex-col gap-1">
            {(projects ?? []).map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="text-sm text-primary hover:underline">{p.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
