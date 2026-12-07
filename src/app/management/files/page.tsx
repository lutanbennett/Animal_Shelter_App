import Link from "next/link";
import { requirePermission } from "@/lib/permissions/require";
import { getT } from "@/lib/i18n/get-t";
import { formatDate } from "@/lib/format";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { driveDocumentUrl, driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { fileKind } from "@/lib/uploads/file-kind";

/**
 * Management → Files (#fbrow, stage 1): browse the DATABASE INDEX (file_index, 0494) by the record each file hangs off, never the
 * Drive tree. The view is security_invoker, so every row has already passed the source table's own card and shelter rules; this page
 * adds no rule of its own beyond files.browse at read. Nothing here writes: there are no action controls, only links.
 */

const AREAS = ["residents", "projects", "maintenance", "events", "bills", "outreach"] as const;
type Area = (typeof AREAS)[number];

const GROUPS_PER_PAGE = 50;
const FILES_PER_PAGE = 48;
/** Stands in the URL for files whose owning record has no group (bills). */
const NO_GROUP = "none";

type Group = { group_id: string | null; group_name: string | null; file_count: number };
type FileRow = {
  id: string;
  owner_type: string;
  category: string | null;
  date_taken: string | null;
  uploaded_at: string;
  uploaded_by: string | null;
  file_name: string | null;
  media_kind: string | null;
  drive_file_id: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function FilesPage(props: PageProps<"/management/files">) {
  const { supabase } = await requirePermission("files.browse", "read");
  const { t } = await getT();
  const p = t.management.files;
  const params = await props.searchParams;
  const area = AREAS.find((a) => a === one(params.area));
  const rawGroup = one(params.group);
  const group = rawGroup && (rawGroup === NO_GROUP || UUID.test(rawGroup)) ? rawGroup : undefined;
  const page = Math.max(1, Math.floor(Number(one(params.page))) || 1);

  const href = (a?: Area, g?: string, n = 1) => {
    const q = new URLSearchParams();
    if (a) q.set("area", a);
    if (g) q.set("group", g);
    if (n > 1) q.set("page", String(n));
    const s = q.toString();
    return s ? `/management/files?${s}` : "/management/files";
  };

  // Bills have no owning name, so they go straight to the file list.
  const openGroup = area === "bills" ? NO_GROUP : group;

  let body: React.ReactNode;
  let total = 0;
  let perPage = GROUPS_PER_PAGE;
  let groupName: string | null = null;
  let failed = false;

  if (!area) {
    const counts = await Promise.all(
      AREAS.map((a) => supabase.from("file_index").select("id", { count: "exact", head: true }).eq("area", a)),
    );
    failed = counts.some((c) => c.error);
    const shown = AREAS.map((a, i) => ({ a, n: counts[i].count ?? 0 })).filter((x) => x.n > 0);
    body = shown.length ? (
      <ul className="divide-y divide-border rounded-lg border border-border">
        {shown.map(({ a, n }) => (
          <li key={a}>
            <Link href={href(a)} className="flex justify-between gap-3 p-3 hover:bg-surface-hover">
              <span>{p.areas[a]}</span>
              <span className="text-muted">{p.fileCount(n)}</span>
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted">{p.empty}</p>
    );
  } else if (!openGroup) {
    const from = (page - 1) * GROUPS_PER_PAGE;
    const res = await supabase
      .from("file_index_groups")
      .select("group_id, group_name, file_count", { count: "exact" })
      .eq("area", area)
      .order("group_name", { nullsFirst: false })
      .order("group_id")
      .range(from, from + GROUPS_PER_PAGE - 1)
      .returns<Group[]>();
    failed = !!res.error;
    total = res.count ?? 0;
    body = res.data?.length ? (
      <ul className="divide-y divide-border rounded-lg border border-border">
        {res.data.map((g) => (
          <li key={g.group_id ?? NO_GROUP}>
            <Link href={href(area, g.group_id ?? NO_GROUP)} className="flex justify-between gap-3 p-3 hover:bg-surface-hover">
              <span>{g.group_name ?? p.unnamed}</span>
              <span className="text-muted">{p.fileCount(g.file_count)}</span>
            </Link>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted">{p.empty}</p>
    );
  } else {
    perPage = FILES_PER_PAGE;
    const from = (page - 1) * FILES_PER_PAGE;
    let query = supabase
      .from("file_index")
      .select("id, owner_type, category, date_taken, uploaded_at, uploaded_by, file_name, media_kind, drive_file_id, group_name", {
        count: "exact",
      })
      .eq("area", area);
    if (area !== "bills") query = openGroup === NO_GROUP ? query.is("group_id", null) : query.eq("group_id", openGroup);
    const res = await query
      .order("uploaded_at", { ascending: false })
      .order("id")
      .range(from, from + FILES_PER_PAGE - 1)
      .returns<(FileRow & { group_name: string | null })[]>();
    failed = !!res.error;
    total = res.count ?? 0;
    const files = res.data ?? [];
    if (area !== "bills") groupName = files[0]?.group_name ?? p.unnamed;

    // Names come from app_users under its own row rules; where a login may not read it, the uploader shows as a dash.
    const ids = [...new Set(files.map((f) => f.uploaded_by).filter((v): v is string => !!v))];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data } = await supabase.from("app_users").select("id, email, display_name").in("id", ids);
      for (const u of data ?? []) names.set(u.id, u.display_name || String(u.email ?? "").split("@")[0]);
    }

    body = files.length ? (
      <ul className="divide-y divide-border rounded-lg border border-border">
        {files.map((f) => {
          // Project and maintenance photo tables keep no file name; everything in them is a picture.
          const kind = f.file_name ? fileKind(f.file_name) : "image";
          const video = f.media_kind === "video";
          const url = video
            ? videoUrl(f.drive_file_id)
            : kind === "image"
              ? driveImageUrl(f.drive_file_id, 1200)
              : driveDocumentUrl(f.drive_file_id);
          return (
            <li key={f.id}>
              <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-3 hover:bg-surface-hover">
                {kind === "image" && !video ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={driveImageUrl(f.drive_file_id, 160)} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded object-cover" />
                ) : (
                  <FileTypeIcon kind={kind} className="h-12 w-12 p-2" />
                )}
                <span className="min-w-0">
                  <span className="block break-words">{f.file_name ?? p.untitled}</span>
                  <span className="block text-sm text-muted">
                    {[
                      p.types[f.owner_type as keyof typeof p.types],
                      f.category,
                      f.date_taken ? p.taken(formatDate(f.date_taken)) : null,
                      p.uploaded(formatDate(f.uploaded_at), (f.uploaded_by && names.get(f.uploaded_by)) || "—"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="text-muted">{p.empty}</p>
    );
  }

  const pages = Math.ceil(total / perPage);

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">{p.title}</h1>
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href={href()} className="underline">{p.title}</Link>
        {area && (
          <>
            <span>/</span>
            <Link href={href(area)} className="underline">{p.areas[area]}</Link>
          </>
        )}
        {groupName && (
          <>
            <span>/</span>
            <span>{groupName}</span>
          </>
        )}
      </nav>
      {failed ? <p role="alert" className="text-danger">{p.failed}</p> : body}
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={href(area, group, page - 1)} className="underline">{p.previous}</Link> : <span />}
          <span className="text-muted">{p.pageOf(page, pages)}</span>
          {page < pages ? <Link href={href(area, group, page + 1)} className="underline">{p.next}</Link> : <span />}
        </nav>
      )}
    </main>
  );
}
