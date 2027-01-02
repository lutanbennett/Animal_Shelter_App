import Link from "@/components/Link";
import { redirect, unstable_rethrow } from "next/navigation";
import { ArrowUp, ChevronRight, Folder } from "lucide-react";
import { requirePermission } from "@/lib/permissions/require";
import { noteShownFiles } from "@/lib/photos/check-once";
import { getT } from "@/lib/i18n/get-t";
import { formatDate } from "@/lib/format";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { driveDocumentUrl, driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { fileKind } from "@/lib/uploads/file-kind";
import { PHOTO_CATEGORIES } from "@/lib/google/drive-client";
import { OWNER_TYPES, applyFlatFilter, parseFlatFilter, type FlatFilter } from "@/lib/files/flat-filter";
import { filterParams, readFilesWords } from "@/lib/files/sentence-words";
import { AdvancedFilters } from "@/components/FoldedBar";
import { FilterTags } from "@/components/FilterTags";
import { DateInput } from "@/components/DateInput";
import { todayIso } from "@/lib/format";
import type { Named } from "@/lib/search/sentence";
import { fileNames, residentMatches } from "./ask";

/**
 * Management → Files (#fbrow, stage 1): browse the DATABASE INDEX (file_index, 0494) by the record each file hangs off, never the
 * Drive tree. The view is security_invoker, so every row has already passed the source table's own card and shelter rules; this page
 * adds no rule of its own beyond files.browse at read. Nothing here writes: there are no action controls, only links.
 *
 * It looks like a file explorer (folders, a path bar, files as large icons), but a "folder" is only a grouping of indexed rows:
 * area, then the owning record. The index has no deeper levels, so there is no side tree. Counts come from the same view, so a
 * folder never counts a row the login cannot see.
 *
 * Not every file is here (#d2cua, docs/decisions/2026-12-08-files-page-kinds.md): the "not listed" panel says which and where.
 *
 * Stage 2: `?view=all` is one flat list across every folder, narrowed by name, category, month and kind (src/lib/files/flat-filter.ts).
 * The search form is a plain GET, so the filters live in the address and a filtered view can be linked and reloaded.
 *
 * #fchat t3: the sentence box (`?ask=`) only turns words into those same address filters, without AI, and redirects.
 */

/** The top levels are whatever file_index_areas emits (0568, #fpnav): the page holds no list of areas. Only the words for them are here. */
type Area = string;
type AreaRow = { parent_area: string; area: string; file_count: number };

const GROUPS_PER_PAGE = 50;
const FILES_PER_PAGE = 48;
/** Stands in the URL for files whose owning record has no group (bills). */
const NO_GROUP = "none";

type Group = { group_id: string | null; group_name: string | null; year: string | null; file_count: number };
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

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2";
const TILE = "flex h-full flex-col items-center gap-1 rounded-lg border border-transparent p-2 text-center hover:border-border hover:bg-surface-hover";
const FOLDER = "fill-amber-300 text-amber-500";
const FIELD = "rounded border border-border bg-transparent px-2 py-2";

function FolderGrid({ folders }: { folders: { key: string; href: string; name: string; detail: string }[] }) {
  return (
    <ul className={GRID}>
      {folders.map((f) => (
        <li key={f.key}>
          <Link href={f.href} className={TILE}>
            <Folder aria-hidden strokeWidth={1} className={`h-20 w-20 ${FOLDER}`} />
            <span className="line-clamp-2 w-full break-words text-sm">{f.name}</span>
            <span className="text-xs text-muted">{f.detail}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function FilesPage(props: PageProps<"/management/files">) {
  const { supabase } = await requirePermission("files.browse", "read");
  const { t } = await getT();
  const p = t.management.files;
  const params = await props.searchParams;
  // The levels the login can see. A parent or area in the address that is not among them is ignored, never trusted.
  const areaRes = await supabase.from("file_index_areas").select("parent_area, area, file_count").returns<AreaRow[]>();
  const areaRows = areaRes.data ?? [];
  const area = areaRows.find((r) => r.area === one(params.area))?.area;
  const parent = areaRows.find((r) => r.area === area)?.parent_area ?? areaRows.find((r) => r.parent_area === one(params.parent))?.parent_area;
  const areaWord = (a: string) => (p.areas as Record<string, string>)[a] ?? a;
  const parentWord = (a: string) => (p.parents as Record<string, string>)[a] ?? a;
  const rawYear = one(params.year);
  const year = rawYear && /^(\d{4}|Undated)$/.test(rawYear) ? rawYear : undefined;
  const rawGroup = one(params.group);
  const group = rawGroup && (rawGroup === NO_GROUP || UUID.test(rawGroup)) ? rawGroup : undefined;
  const page = Math.max(1, Math.floor(Number(one(params.page))) || 1);

  const flat = one(params.view) === "all";
  const filter = parseFlatFilter(params);

  // #fchat t3: the sentence, and the names it is read against, under this login's cards.
  const asked = (one(params.ask) ?? "").trim().slice(0, 200);
  const said = (one(params.said) ?? "").trim().slice(0, 200);
  let named: Named[] = [];
  let askFailed = false;
  if (asked || said || filter.zone || filter.animal) {
    try {
      named = await fileNames(supabase);
    } catch {
      askFailed = true;
    }
  }
  if (asked && !askFailed) {
    const read = readFilesWords(asked, { today: todayIso(), named });
    const q = new URLSearchParams({ view: "all", ...(read.sentence ? { said: asked, ...filterParams(read) } : { q: read.term.slice(0, 100) }) });
    redirect(`/management/files?${q}`);
  }
  const reread = said ? readFilesWords(said, { today: todayIso(), named }) : null;
  const unread = reread?.sentence ? reread.unread : [];

  const flatHref = (n: number, without?: keyof FlatFilter) => {
    const q = new URLSearchParams({ view: "all" });
    for (const [k, v] of Object.entries(filter)) if (v && k !== without) q.set(k, v);
    if (said) q.set("said", said);
    if (n > 1) q.set("page", String(n));
    return `/management/files?${q}`;
  };

  const href = (a?: Area, g?: string, n = 1, y?: string, par?: string) => {
    const q = new URLSearchParams();
    if (par && !a) q.set("parent", par);
    if (a) q.set("area", a);
    if (g) q.set("group", g);
    if (y) q.set("year", y);
    if (n > 1) q.set("page", String(n));
    const s = q.toString();
    return s ? `/management/files?${s}` : "/management/files";
  };

  // A folder is open once a year or a group is chosen.
  const openGroup = year ?? group;

  async function fileList(files: (FileRow & { group_name: string | null })[]) {
    // Check once (#phstd t9): the rows were read by this login (file_index, RLS); public ones are taken out with one ask.
    await noteShownFiles(supabase, files.map((f) => f.drive_file_id));
    // Names come from file_uploader_names (name-only, files.browse), with app_users as the fallback.
    const ids = [...new Set(files.map((f) => f.uploaded_by).filter((v): v is string => !!v))];
    const names = new Map<string, string>();
    if (ids.length) {
      // file_uploader_names (0596) answers for any login holding files.browse, names only. If it is missing (production gets the
      // migration first, but be safe) or returns nothing for a row, fall back to app_users, which opens for the cards that work with logins.
      const { data: found, error: fnError } = await supabase.rpc("file_uploader_names", { p_ids: ids });
      for (const x of (fnError ? [] : (found as { id: string; display_name: string | null }[] | null)) ?? []) if (x.display_name) names.set(x.id, x.display_name);
      if (names.size < ids.length) {
        const { data } = await supabase.from("app_users").select("id, email, display_name").in("id", ids);
        for (const u of data ?? []) if (!names.has(u.id)) names.set(u.id, u.display_name || String(u.email ?? "").split("@")[0]);
      }
    }

    return (
      <ul className={GRID}>
        {files.map((f) => {
          // Project and maintenance photo tables keep no file name; everything in them is a picture.
          const kind = f.file_name ? fileKind(f.file_name) : "image";
          const video = f.media_kind === "video";
          const url = video
            ? videoUrl(f.drive_file_id)
            : kind === "image"
              ? driveImageUrl(f.drive_file_id, 1200)
              : driveDocumentUrl(f.drive_file_id);
          const name = f.file_name ?? p.untitled;
          const details = [
            p.types[f.owner_type as keyof typeof p.types],
            flat ? f.group_name : null,
            // An adoption update's photos are filed under the day the news arrived (YYYYMMDD), which is not a category.
            f.category && /^\d{8}$/.test(f.category) ? p.adoptionUpdate : f.category,
            f.date_taken ? p.taken(formatDate(f.date_taken)) : null,
            p.uploaded(formatDate(f.uploaded_at), (f.uploaded_by && names.get(f.uploaded_by)) || "—"),
          ]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={f.id}>
              <a href={url} target="_blank" rel="noreferrer" title={`${name}
${details}`} className={TILE}>
                {kind === "image" && !video ? (
                  <img src={driveImageUrl(f.drive_file_id, 400)} alt="" loading="lazy" className="h-24 w-full rounded object-cover" />
                ) : (
                  <FileTypeIcon kind={kind} className="h-24 w-24 p-4" />
                )}
                <span className="line-clamp-2 w-full break-all text-sm">{name}</span>
                <span className="line-clamp-3 w-full text-xs text-muted">{details}</span>
              </a>
            </li>
          );
        })}
      </ul>
    );
  }

  let body: React.ReactNode;
  let total = 0;
  let perPage = GROUPS_PER_PAGE;
  let groupName: string | null = null;
  let failed = false;
  let nothing = false;

  if (flat) {
    perPage = FILES_PER_PAGE;
    const from = (page - 1) * FILES_PER_PAGE;
    const columns = "id, owner_type, category, date_taken, uploaded_at, uploaded_by, file_name, media_kind, drive_file_id, group_name";
    let files: (FileRow & { group_name: string | null })[] = [];
    if (filter.zone || filter.animal || filter.profile) {
      try {
        const match = await residentMatches(supabase, filter, from, FILES_PER_PAGE);
        total = match.total;
        if (!match.ids.length && total) redirect(flatHref(1));
        if (match.ids.length) {
          const res = await supabase.from("file_index").select(columns).in("id", match.ids).returns<typeof files>();
          failed = !!res.error;
          const byId = new Map((res.data ?? []).map((x) => [x.id, x]));
          files = match.ids.flatMap((id) => byId.get(id) ?? []);
        }
      } catch (e) {
        unstable_rethrow(e);
        failed = true;
      }
    } else {
      const res = await applyFlatFilter(supabase.from("file_index").select(columns, { count: "exact" }), filter)
        .order("uploaded_at", { ascending: false })
        .order("id")
        .range(from, from + FILES_PER_PAGE - 1)
        .returns<typeof files>();
      // A page past the end (an old link) goes back to the first: PostgREST answers PGRST103 and gives no count.
      if (res.error?.code === "PGRST103") redirect(flatHref(1));
      failed = !!res.error;
      total = res.count ?? 0;
      files = res.data ?? [];
    }
    nothing = !files.length;
    body = (
      <>
        <p role="status" className="text-sm text-muted">{p.fileCount(total)}</p>
        {files.length ? await fileList(files) : <p className="text-muted">{p.noMatch}</p>}
      </>
    );
  } else if (!area) {
    failed = !!areaRes.error;
    const shown = areaRows.filter((r) => r.file_count > 0 && (!parent || r.parent_area === parent));
    // Top level: the parents. Inside a parent: its areas.
    const folders = parent
      ? shown.map((r) => ({ key: r.area, href: href(r.area), name: areaWord(r.area), detail: p.fileCount(r.file_count) }))
      : [...new Set(shown.map((r) => r.parent_area))].map((par) => ({
          key: par,
          href: href(undefined, undefined, 1, undefined, par),
          name: parentWord(par),
          detail: p.fileCount(shown.filter((r) => r.parent_area === par).reduce((n, r) => n + r.file_count, 0)),
        }));
    nothing = !folders.length;
    body = folders.length ? (
      <FolderGrid folders={folders} />
    ) : (
      <p className="text-muted">{p.empty}</p>
    );
  } else if (!openGroup) {
    const from = (page - 1) * GROUPS_PER_PAGE;
    const res = await supabase
      .from("file_index_groups")
      .select("group_id, group_name, year, file_count", { count: "exact" })
      .eq("area", area)
      .order("year", { ascending: false, nullsFirst: false })
      .order("group_name", { nullsFirst: false })
      .order("group_id")
      .range(from, from + GROUPS_PER_PAGE - 1)
      .returns<Group[]>();
    failed = !!res.error;
    total = res.count ?? 0;
    nothing = !res.data?.length;
    body = res.data?.length ? (
      <FolderGrid
        folders={res.data.map((g) => ({
          key: g.year ?? g.group_id ?? NO_GROUP,
          // A year folder (bills) opens by year; any other by its owning record.
          href: g.year ? href(area, undefined, 1, g.year) : href(area, g.group_id ?? NO_GROUP),
          name: g.year ? (g.year === "Undated" ? p.undated : g.year) : (g.group_name ?? p.unnamed),
          detail: p.fileCount(g.file_count),
        }))}
      />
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
    if (year) query = query.eq("year", year);
    else query = openGroup === NO_GROUP ? query.is("group_id", null) : query.eq("group_id", openGroup);
    const res = await query
      .order("uploaded_at", { ascending: false })
      .order("id")
      .range(from, from + FILES_PER_PAGE - 1)
      .returns<(FileRow & { group_name: string | null })[]>();
    failed = !!res.error;
    total = res.count ?? 0;
    const files = res.data ?? [];
    groupName = year ? (year === "Undated" ? p.undated : year) : (files[0]?.group_name ?? p.unnamed);

    nothing = !files.length;

    body = files.length ? await fileList(files) : <p className="text-muted">{p.empty}</p>;
  }

  const pages = Math.ceil(total / perPage);
  const path: { name: string; href: string }[] = [{ name: p.title, href: href() }];
  if (flat) path.push({ name: p.allFiles, href: "/management/files?view=all" });
  else {
    if (parent) path.push({ name: parentWord(parent), href: href(undefined, undefined, 1, undefined, parent) });
    if (area) path.push({ name: areaWord(area), href: href(area) });
  }
  if (!flat && area && groupName && (group || year)) path.push({ name: groupName, href: year ? href(area, undefined, 1, year) : href(area, group) });
  const up = path.at(-2);

  const nameOf = (kind: string, id: string) => named.find((n) => n.kind === kind && n.id === id)?.names[0] ?? p.unnamed;
  const tagText: [keyof FlatFilter, string][] = [
    ["q", `${p.search}: ${filter.q}`],
    ["category", filter.category === "Medical" ? p.medicalAll : (p.categories as Record<string, string>)[filter.category]],
    ["month", `${p.month}: ${filter.month}`],
    ["type", (p.types as Record<string, string>)[filter.type]],
    ["from", p.fromDay(filter.from ? formatDate(filter.from) : "")],
    ["to", p.toDay(filter.to ? formatDate(filter.to) : "")],
    ["area", p.areas.bills],
    ["zone", filter.zone ? p.zone(nameOf("zone", filter.zone)) : ""],
    ["animal", filter.animal ? nameOf("animal", filter.animal) : ""],
    ["profile", p.profilePictures],
  ];
  const tags = tagText
    .filter(([k]) => filter[k])
    .map(([k, label]) => ({ key: k, label, href: flatHref(1, k), removeLabel: t.common.removeFilter(label) }));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">{p.title}</h1>
      <div className="flex items-center gap-2">
        {up ? (
          <Link href={up.href} aria-label={p.up} title={p.up} className="rounded border border-border p-2 hover:bg-surface-hover">
            <ArrowUp className="h-4 w-4" />
          </Link>
        ) : (
          <span aria-hidden className="rounded border border-border p-2 text-muted opacity-40">
            <ArrowUp className="h-4 w-4" />
          </span>
        )}
        <nav aria-label={p.path} className="min-w-0 flex-1 rounded border border-border px-2 py-1">
          <ol className="flex flex-wrap items-center gap-1 text-sm">
            <li>
              <Folder aria-hidden className={`h-4 w-4 ${FOLDER}`} />
            </li>
            {path.map((step, i) => (
              <li key={step.href} className="flex items-center gap-1">
                {i > 0 && <ChevronRight aria-hidden className="h-4 w-4 text-muted" />}
                <Link href={step.href} aria-current={i === path.length - 1 ? "page" : undefined} className="rounded px-1 py-1 hover:bg-surface-hover">
                  {step.name}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </div>
      <form key={said} method="get" action="/management/files" className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1 font-medium text-muted">
          {p.ask}
          <input type="search" name="ask" defaultValue={said} placeholder={p.askHint} maxLength={200} className={`w-full text-foreground ${FIELD}`} />
        </label>
        <button type="submit" className="min-h-11 rounded border border-border px-4 hover:bg-surface-hover">{p.askButton}</button>
      </form>
      {askFailed && <p role="alert" className="text-danger">{p.failed}</p>}
      {flat ? (
        <>
        <AdvancedFilters label={t.common.advancedFilters} badge={tags.length ? t.common.filtersOn(tags.length) : null}>
        {/* Keyed by the filter so the fields refill when the address changes without a full load. */}
        <form key={flatHref(1)} method="get" action="/management/files" className="flex flex-wrap items-end gap-2 text-sm">
          <input type="hidden" name="view" value="all" />
          {/* Set by a sentence; kept when the fields are changed, and taken off by their tags. */}
          {(["area", "zone", "animal", "profile"] as const).map((k) => filter[k] && <input key={k} type="hidden" name={k} value={filter[k]} />)}
          {([["from", p.dateFrom], ["to", p.dateTo]] as const).map(([k, label]) => (
            <label key={k} className="flex flex-col gap-1">
              {label}
              <DateInput name={k} defaultValue={filter[k]} className={FIELD} />
            </label>
          ))}
          <label className="flex flex-col gap-1">
            {p.search}
            <input type="search" name="q" defaultValue={filter.q} className={FIELD} />
          </label>
          <label className="flex flex-col gap-1">
            {p.category}
            <select name="category" defaultValue={filter.category} className={FIELD}>
              <option value="">{p.any}</option>
              {PHOTO_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c === "Medical" ? p.medicalAll : p.categories[c]}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            {p.month}
            <input type="month" name="month" defaultValue={filter.month} placeholder="2026-11" className={FIELD} />
          </label>
          <label className="flex flex-col gap-1">
            {p.kind}
            <select name="type" defaultValue={filter.type} className={FIELD}>
              <option value="">{p.any}</option>
              {OWNER_TYPES.map((o) => (
                <option key={o} value={o}>{p.types[o]}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded border border-border px-3 py-2 hover:bg-surface-hover">{p.show}</button>
          <Link href="/management/files?view=all" className="py-2 underline">{p.clear}</Link>
          <p className="basis-full text-xs text-muted">{p.filterNote}</p>
        </form>
        </AdvancedFilters>
        <FilterTags
          note={said ? p.youAsked(said) : null}
          label={t.common.showing}
          tags={tags}
          warning={unread.length ? p.notUnderstood(unread.map((u) => `“${u}”`).join(", ")) : null}
        />
        </>
      ) : (
        <Link href="/management/files?view=all" className="inline-block text-sm underline">{p.allFilesLink}</Link>
      )}
      {failed ? <p role="alert" className="text-danger">{p.failed}</p> : body}
      {/* What the index leaves out on purpose (0494), as fixed words: nothing is counted or read. Open when the listing is empty. */}
      <details key={String(nothing)} open={nothing} className="text-sm text-muted">
        <summary className="cursor-pointer py-1">{p.notListed}</summary>
        <ul className="list-disc space-y-1 pl-5">
          {p.notListedItems.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
      {pages > 1 && (
        <nav className="flex items-center justify-between text-sm">
          {page > 1 ? <Link href={flat ? flatHref(page - 1) : href(area, group, page - 1, year, parent)} className="underline">{p.previous}</Link> : <span />}
          <span className="text-muted">{p.pageOf(page, pages)}</span>
          {page < pages ? <Link href={flat ? flatHref(page + 1) : href(area, group, page + 1, year, parent)} className="underline">{p.next}</Link> : <span />}
        </nav>
      )}
    </main>
  );
}
