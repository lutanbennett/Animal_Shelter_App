"use client";

import { labelIn, type Labels } from "@/lib/i18n/labels";
import Link from "@/components/Link";
import { useSearchParams } from "next/navigation";
import { usePressNav } from "@/components/usePressNav";
import { PressedMark } from "@/components/LinkPending";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Download, PawPrint, Zap } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { FoldedBar } from "@/components/FoldedBar";
import { CopyTagLink } from "@/components/CopyTagLink";
import { SECTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { placeName } from "@/lib/enclosures/names";
import { SYSTEM_ZONE } from "@/lib/enclosures/options";
import { ZoneName } from "@/components/ZoneName";
import { statusLabel } from "@/lib/i18n/enum-labels";
import { ADOPTED, DECEASED } from "@/lib/residents/status";
import { residentTagPath } from "@/lib/tags/links";
import { driveImageUrl } from "@/lib/google/drive-client";
import { SORT_KEYS, type ListSort, type SortKey } from "@/lib/residents/sort";

export type ResidentRow = {
  resident_id: string;
  name: string;
  resident_code: string;
  thai_name: string | null;
  other_names: string | null;
  current_status: string | null;
  enclosure_id: string | null;
  enclosure_name: string | null;
  labels: Labels;
  zone_id: string | null;
  zone_name: string | null;
  zone_internal: boolean | null;
  zone_colour: string | null;
};

function fullName(resident: Pick<ResidentRow, "name" | "thai_name">) {
  return resident.thai_name
    ? `${resident.name} (${resident.thai_name})`
    : resident.name;
}

export function ResidentsTable({
  residents,
  photos,
  tagOrigin,
  sort,
  sortLinks,
  exportHref,
  exportFilename,
  canRegister,
  actions = { logImmunizations: true, bookVisit: true, download: true },
}: {
  residents: ResidentRow[];
  /** Profile photo by resident id (src/lib/residents/list-photos.ts); no entry means none. */
  photos: Record<string, string>;
  /** Origin for each row's RFID-card link (src/lib/tags/origin.ts). */
  tagOrigin: string | null;
  /** The order the list is in (?sort= and ?dir=). */
  sort: ListSort;
  /** Where a click on each heading goes: that column A to Z, or the same one reversed, every filter kept. */
  sortLinks: Record<SortKey, string>;
  /** The spreadsheet download for the list as filtered: `/residents/export` with the page's own query string. */
  exportHref: string;
  /** The name that download will save under, so the page can say where it went. */
  exportFilename: string;
  /** Which of the list's buttons this login may use; each target page refuses the rest, so they are not offered. */
  canRegister: boolean;
  actions?: { logImmunizations: boolean; bookVisit: boolean; download: boolean };
}) {
  const { t, locale } = useI18n();
  const { pressed, go } = usePressNav();
  // The list's own filters, carried to the resident so Back to residents returns to the same list.
  const listQuery = useSearchParams().toString();
  const residentHref = (id: string) =>
    listQuery ? `/residents/${id}?list=${encodeURIComponent(listQuery)}` : `/residents/${id}`;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // The Actions bar: null follows the ticks (open while any resident is ticked), a press overrides until they go.
  const [actionsChosen, setActionsChosen] = useState<boolean | null>(null);
  if (selected.size === 0 && actionsChosen === false) setActionsChosen(null);
  const actionsOpen = actionsChosen ?? selected.size > 0;
  const hasActions = actions.download || actions.logImmunizations || actions.bookVisit || canRegister;
  const [downloading, setDownloading] = useState<string | null>(null);
  // How many ticked residents the last change of filters took out of the list (and so unticked).
  const [dropped, setDropped] = useState(0);

  // A tick only ever stands for a resident on screen. The filters navigate on the client, so this
  // component and its ticks outlive a change of zone or search; without this, a resident the new
  // filters hide would still be ticked and still be booked. Adjusted during render, not in an
  // effect, so the buttons never draw once with the hidden ids in their links.
  const listedKey = residents.map((r) => r.resident_id).join(",");
  const [prevListedKey, setPrevListedKey] = useState(listedKey);
  if (listedKey !== prevListedKey) {
    setPrevListedKey(listedKey);
    const listed = new Set(residents.map((r) => r.resident_id));
    const kept = new Set([...selected].filter((id) => listed.has(id)));
    setDropped(selected.size - kept.size);
    if (kept.size !== selected.size) setSelected(kept);
  }

  // Select all takes the rows the actions are for: not the deceased (both forms leave them out of
  // their pickers, so the count would lie) and not the adopted (no longer the shelter's to book or
  // vaccinate). Either can still be ticked by hand (docs/decisions/2026-10-09-residents-select-all.md).
  const selectable = residents.filter(
    (r) => r.current_status !== DECEASED && r.current_status !== ADOPTED,
  );
  const leftOut = residents.length - selectable.length;
  const allTicked =
    selectable.length > 0 && selectable.every((r) => selected.has(r.resident_id));
  const selectAllLabel = allTicked
    ? t.residents.list.table.unselectAll
    : t.residents.list.table.selectAll(selectable.length, leftOut);
  // Some ticked but not all: the box shows a dash rather than claim either.
  const selectAllRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selected.size > 0 && !allTicked;
    }
  }, [selected, allTicked]);

  function toggleAll() {
    setDropped(0);
    setSelected(
      allTicked
        ? new Set()
        : new Set([...selected, ...selectable.map((r) => r.resident_id)]),
    );
  }

  function toggle(id: string) {
    setDropped(0);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  // Whole-row click opens the resident. Clicks that land on the checkbox or
  // the name link itself are left alone so their own behaviour (toggle,
  // middle-click / cmd-click to open in a new tab) still works.
  function openResident(
    event: React.MouseEvent<HTMLTableRowElement>,
    residentId: string,
  ) {
    const target = event.target as HTMLElement;
    if (target.closest("a, input, button, label")) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    go(residentHref(residentId), residentId);
  }

  const columnName: Record<SortKey, string> = {
    id: t.residents.list.table.id,
    name: t.residents.list.table.resident,
    enclosure: t.residents.list.table.enclosure,
    zone: t.residents.list.table.zone,
    status: t.residents.list.table.status,
    location: t.residents.list.table.location,
  };
  /** A heading that sorts: a link (it navigates, so a refresh, Back and a shared link keep the order), with the direction in aria-sort as well as the arrow. */
  function sortHeading(key: SortKey, className: string) {
    const active = sort.key === key;
    const label = active
      ? t.residents.list.table.sortLabel(columnName[key], sort.dir)
      : t.residents.list.table.sortHeading(columnName[key]);
    return (
      <th
        className={`px-2 py-2 lg:px-4 font-medium ${className}`}
        aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      >
        <Link href={sortLinks[key]} title={label} aria-label={label} className="inline-flex items-center gap-1 hover:text-foreground">
          {columnName[key]}
          {active && (sort.dir === "asc" ? <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" /> : <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />)}
        </Link>
      </th>
    );
  }

  const bookingHref =
    selected.size > 0
      ? `/clinic-visits/new?residentIds=${[...selected].join(",")}`
      : "/clinic-visits/new";
  const immunizationHref =
    selected.size > 0
      ? `/immunizations/new?residentIds=${[...selected].join(",")}`
      : "/immunizations/new";

  // Ticked rows narrow the file to those residents (still inside the filters); none ticked is the
  // whole list as shown. The server names the file; this mirrors it (src/lib/residents/export.ts).
  const downloadHref =
    selected.size > 0
      ? `${exportHref}${exportHref.includes("?") ? "&" : "?"}ids=${[...selected].join(",")}`
      : exportHref;
  const downloadName =
    selected.size > 0 ? exportFilename.replace("residents-", "residents-selected-") : exportFilename;
  const downloadLabel =
    selected.size > 0 ? t.residents.list.downloadCount(selected.size) : t.residents.list.download;
  const downloadLink = (
    <a
      href={downloadHref}
      download={downloadName}
      onClick={() => setDownloading(downloadName)}
      title={downloadLabel}
      aria-label={downloadLabel}
      className="inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded border border-border px-2 py-2 lg:px-4 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0"
    >
      <Download aria-hidden="true" className="h-5 w-5 shrink-0 md:h-4 md:w-4" />
      <span>{downloadLabel}</span>
    </a>
  );

  return (
    <div className="flex flex-col gap-3">
      {hasActions && (
        <FoldedBar
          label={t.common.actionsBar}
          badge={selected.size > 0 ? t.residents.list.selectedCount(selected.size) : null}
          icon={Zap}
          open={actionsOpen}
          onToggle={() => setActionsChosen(!actionsOpen)}
        >
          {/* One to a row on a narrow phone, so a long label wraps inside its button rather than spilling out. */}
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex lg:flex-wrap lg:justify-end [&>a]:min-w-0 [&>a]:justify-center [&>a]:text-center">
          {actions.download && downloadLink}
          {actions.logImmunizations && <ActionLink
            href={immunizationHref}
            iconOnlyOnMobile={false}
            label={
              selected.size > 0
                ? t.residents.list.logImmunizationsCount(selected.size)
                : t.residents.list.logImmunizations
            }
            icon={SECTION_ICONS.immunizations}
          />}
          {actions.bookVisit && <ActionLink
            href={bookingHref}
            iconOnlyOnMobile={false}
            label={
              selected.size > 0
                ? t.residents.list.bookVetVisitCount(selected.size)
                : t.residents.list.bookVetVisit
            }
            icon={SECTION_ICONS["clinic-visits"]}
          />}
          {canRegister && <ActionLink
            href="/residents/new"
            iconOnlyOnMobile={false}
            label={t.residents.list.newResident}
            icon={PawPrint}
            variant="primary"
          />}
          </div>
        </FoldedBar>
      )}
      {selected.size === 0 ? (
        <p className="hidden text-sm text-muted md:block">{t.residents.list.selectPrompt}</p>
      ) : (
        // The Actions badge says how many are ticked; this line only adds who Select all left out.
        allTicked && leftOut > 0 && <p className="text-sm text-muted">{t.residents.list.selectAllLeftOut(leftOut)}</p>
      )}
      {dropped > 0 && (
        <p role="status" className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">
          {t.residents.list.selectionDropped(dropped)}
        </p>
      )}
      {downloading && (
        <p role="status" className="rounded border border-border bg-surface px-3 py-2 text-sm text-foreground">
          {t.residents.list.downloadSaved(downloading)}
        </p>
      )}

      {/* Phones show only the name (the R-code is on the resident's hub, and
          it would push a long bilingual name into wrapping). The multi-select
          checkboxes and the ID/enclosure/zone/status/location columns are
          desktop-only: on a phone
          several residents are picked from the forms themselves, and the
          enclosure browser at /enclosures covers the rest. */}
      {/* Phones show one column, so the headings are not enough: the same choices as a list. */}
      <div className="flex items-center gap-2 md:hidden">
        <label htmlFor="sort-by" className="whitespace-nowrap text-sm font-medium text-muted">
          {t.residents.list.table.sortBy}
        </label>
        <span className="relative flex">
          <select
            id="sort-by"
            value={SORT_KEYS.find((key) => pressed === `sort:${key}`) ?? sort.key}
            onChange={(event) => go(sortLinks[event.target.value as SortKey], `sort:${event.target.value}`)}
            data-pressed={pressed?.startsWith("sort:") || undefined}
            className="min-h-11 rounded border border-border bg-surface px-3 py-2 text-sm text-foreground"
          >
            {SORT_KEYS.filter((key) => key !== "id").map((key) => (
              <option key={key} value={key}>{columnName[key]}</option>
            ))}
          </select>
          {pressed?.startsWith("sort:") && <PressedMark />}
        </span>
        <Link
          href={sortLinks[sort.key]}
          className="inline-flex min-h-11 items-center gap-1 rounded border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-hover"
        >
          {sort.dir === "asc" ? <ArrowUp aria-hidden="true" className="h-4 w-4" /> : <ArrowDown aria-hidden="true" className="h-4 w-4" />}
          {t.residents.list.table.sortReverse}
        </Link>
      </div>
      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-muted">
            <tr>
                <th className="hidden w-10 px-2 py-2 lg:px-4 md:table-cell">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allTicked}
                    onChange={toggleAll}
                    disabled={selectable.length === 0}
                    className="h-4 w-4 accent-primary disabled:opacity-40"
                    title={selectAllLabel}
                    aria-label={selectAllLabel}
                  />
                </th>
              {sortHeading("id", "hidden md:table-cell")}
              {sortHeading("name", "")}
              {sortHeading("enclosure", "hidden md:table-cell")}
              {sortHeading("zone", "hidden lg:table-cell")}
              {sortHeading("status", "hidden md:table-cell")}
              {/* Copy link (for the RFID card) and edit. The copy button
                  stays on phones: NFC cards are usually written from one. */}
              <th className="w-20 px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {residents.map((resident) => (
              <tr
                key={resident.resident_id}
                onClick={(event) => openResident(event, resident.resident_id)}
                data-pressed={pressed === resident.resident_id || undefined}
                // Deceased rows only appear with "Show all" on, and are
                // dimmed so a list of mostly-living animals still reads at a
                // glance; the Status column names them outright.
                className={`cursor-pointer hover:bg-surface-hover ${
                  resident.current_status === "Deceased" ? "opacity-70" : ""
                }`}
              >
                <td className="hidden p-0 md:table-cell">
                  {/* The label is the tap area: 44 px square, and a label is left alone by the row click. */}
                  <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                    <input
                      type="checkbox"
                      checked={selected.has(resident.resident_id)}
                      onChange={() => toggle(resident.resident_id)}
                      className="h-4 w-4 accent-primary"
                      aria-label={t.residents.list.table.selectAriaLabel(
                        fullName(resident),
                      )}
                    />
                  </label>
                </td>
                <td className="hidden px-2 py-2 lg:px-4 text-muted md:table-cell">
                  {resident.resident_code}
                </td>
                <td className="relative px-2 py-2 lg:px-4 text-foreground">
                  {pressed === resident.resident_id && <PressedMark />}
                  <Link
                    href={residentHref(resident.resident_id)}
                    className="flex min-h-11 items-center gap-3 hover:text-primary hover:underline"
                  >
                    {photos[resident.resident_id] ? (
                      // eslint-disable-next-line @next/next/no-img-element -- the photo route already sizes it
                      <img
                        src={driveImageUrl(photos[resident.resident_id], 160)}
                        alt=""
                        loading="lazy"
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <span
                        role="img"
                        aria-label={t.residents.list.table.noPhoto}
                        title={t.residents.list.table.noPhoto}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-muted"
                      >
                        <PawPrint aria-hidden="true" className="h-4 w-4" />
                      </span>
                    )}
                    {fullName(resident)}
                  </Link>
                </td>
                <td className="hidden px-2 py-2 lg:px-4 text-muted md:table-cell">
                  {placeName(locale, resident.enclosure_name, labelIn(resident.labels, "enclosure_name", "th")) || t.common.dash}
                </td>
                {/* A resident in hospital or with a carer sits in the
                    Lifecycle pseudo-zone; that's the Status column's job,
                    so Zone stays blank rather than say "Lifecycle". */}
                <td className="hidden px-2 py-2 lg:px-4 text-muted lg:table-cell">
                  {resident.zone_name === SYSTEM_ZONE || !resident.zone_name ? (
                    t.common.dash
                  ) : (
                    <ZoneName
                      name={placeName(locale, resident.zone_name, labelIn(resident.labels, "zone_name", "th"))}
                      colour={resident.zone_colour}
                    />
                  )}
                </td>
                <td className="hidden px-2 py-2 lg:px-4 text-muted md:table-cell">
                  {resident.current_status
                    ? statusLabel(t, resident.current_status)
                    : t.common.dash}
                </td>
                <td className="w-20 px-2 py-2 text-right whitespace-nowrap">
                  <CopyTagLink
                    path={residentTagPath(resident.resident_code)}
                    origin={tagOrigin}
                    name={fullName(resident)}
                  />
                </td>
              </tr>
            ))}
            {residents.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-muted">
                  {t.residents.list.table.noMatches}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
