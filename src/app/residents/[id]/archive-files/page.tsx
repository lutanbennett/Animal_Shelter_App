import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireFullResident } from "@/lib/residents/who-and-where";
import { getT } from "@/lib/i18n/get-t";
import { getDriveClient } from "@/lib/google/drive";
import { driveDocumentUrl } from "@/lib/google/drive-client";

/**
 * A closed resident's archive folder, served by the app instead of drive.google.com
 * (docs/decisions/2026-11-11-drive-links-app-served.md). The resident row is read as the caller, so RLS is the
 * check (the same one /api/documents/<id> reaches through can_see_drive_file for the summary and index). The
 * folder is listed as the app owner, then each file is kept only if can_see_drive_file() says this caller may
 * open it, so the list can never show a file its own link would refuse. Every file opens at /api/documents/<id>.
 */
const FOLDER_MIME = "application/vnd.google-apps.folder";
const MAX_FILES = 200;

type Entry = { id: string; name: string; path: string };

async function listTree(folderId: string): Promise<Entry[]> {
  const drive = getDriveClient();
  const out: Entry[] = [];
  let level: { id: string; path: string }[] = [{ id: folderId, path: "" }];
  // One level at a time, the folders of a level listed together.
  for (let depth = 0; depth <= 3 && level.length && out.length < MAX_FILES; depth++) {
    const listings = await Promise.all(
      level.map((folder) =>
        drive.listFiles({
          q: `'${folder.id}' in parents and trashed = false`,
          fields: "files(id,name,mimeType)",
          orderBy: "name",
          pageSize: 200,
        }),
      ),
    );
    const below: { id: string; path: string }[] = [];
    listings.forEach((files, i) => {
      for (const f of files) {
        if (!f.name) continue;
        if (f.mimeType === FOLDER_MIME) below.push({ id: f.id, path: `${level[i].path}${f.name}/` });
        else out.push({ id: f.id, name: f.name, path: level[i].path });
      }
    });
    level = below;
  }
  return out.slice(0, MAX_FILES);
}

export default async function ArchiveFilesPage({ params }: { params: Promise<{ id: string }> }) {
  await requireFullResident();
  const { id } = await params;
  const supabase = await createClient();
  const { t } = await getT();
  const b = t.residents.deceased.banner;

  const { data: resident } = await supabase
    .from("residents")
    .select("id, name, resident_code, drive_folder_id, deceased_archived_at")
    .eq("id", id)
    .maybeSingle();
  if (!resident || !resident.drive_folder_id || !resident.deceased_archived_at) notFound();

  let entries: Entry[] = [];
  let failed = false;
  try {
    entries = await listTree(resident.drive_folder_id);
  } catch {
    failed = true;
  }
  // One question for every file (0662), the same tables and policies as can_see_drive_file.
  const { data: seen, error: seenError } = entries.length
    ? await supabase.rpc("can_see_drive_files", { p_drive_file_ids: entries.map((e) => e.id) })
    : { data: [], error: null };
  if (seenError) failed = true;
  const allowed = new Set((seen ?? []) as string[]);
  const visible = entries.filter((e) => allowed.has(e.id));

  // Grouped by the top folder. The files at the root are the record itself.
  const groupNames: Record<string, string> = b.folderGroups;
  const groups = new Map<string, Entry[]>();
  for (const e of visible) {
    const top = e.path.split("/")[0];
    const heading = top ? (groupNames[top.toLowerCase()] ?? top) : b.folderGroups.record;
    groups.set(heading, [...(groups.get(heading) ?? []), e]);
  }

  return (
    <main className="flex flex-1 flex-col gap-4 p-6">
      <div>
        <Link href={`/residents/${resident.id}`} className="text-sm text-muted hover:text-foreground">
          ← {b.folderBack}
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">{b.folderTitle(`${resident.name} (${resident.resident_code})`)}</h1>
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-danger">{b.folderFailed}</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted">{b.folderEmpty}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {[...groups].map(([heading, files]) => (
            <section key={heading}>
              <h2 className="text-base font-semibold text-foreground">{heading}</h2>
              <ul className="flex flex-col text-sm">
                {files.map((f) => (
                  <li key={f.id}>
                    <a
                      href={driveDocumentUrl(f.id)}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex min-h-11 items-center break-all text-primary underline md:min-h-0 md:py-1 md:pointer-coarse:min-h-11"
                    >
                      {f.path === "" && f.name === "index.html" ? b.folderIndex : f.name}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
