"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { loadSupplierPickerData, type SupplierPickerData } from "@/app/management/suppliers/picker-actions";
import { SupplierStar } from "@/components/SupplierStar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { groupByType, matchesName, type PickerSupplier } from "@/lib/suppliers/picker-groups";

/**
 * The one way to pick a supplier (#spfav): the shared favourites first under their type, then Show more for everyone, by type,
 * with a search box. While the shelter has no favourites the full list shows. A supplier already on the record always shows.
 * Use it for any supplier field added later. Give `name` for a form that posts, and `value` + `onChange` or `defaultValue`.
 *
 * Not inside a <label>: a click in the list would be passed to the button and close it. Pass `label` instead.
 *
 * `flat` drops the grouping by type, for a field whose suppliers all share one (every clinic is a vet, #clfav). `alwaysShow` keeps
 * suggestions in the short list beside the favourites. `required` refuses an empty choice the way a required <select> does.
 */
export function SupplierPicker({
  suppliers,
  label,
  emptyLabel,
  value,
  defaultValue = "",
  onChange,
  name,
  fieldName,
  disabled = false,
  canStar = false,
  flat = false,
  alwaysShow = [],
  required = false,
  className = "",
}: {
  /** The suppliers this field offers; which ones (archived or not) stays the caller's choice. */
  suppliers: PickerSupplier[];
  label: string;
  /** The choice that means none, e.g. "No supplier". */
  emptyLabel: string;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  name?: string;
  /** A handle for tests on the button, where there is no `name`. */
  fieldName?: string;
  disabled?: boolean;
  /** suppliers.directory at edit (or Admin). Defaults to false, so a caller that forgets offers no star. */
  canStar?: boolean;
  /** One list, no type headings. */
  flat?: boolean;
  /** Ids shown in the short list as well as the favourites (a suggestion the form made). */
  alwaysShow?: string[];
  /** The form will not post with nothing chosen. */
  required?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const s = t.management.suppliers.picker;
  const [own, setOwn] = useState(defaultValue);
  const selected = value ?? own;
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SupplierPickerData | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const loaded = data?.ok ? data : null;
  const chosen = suppliers.find((x) => x.id === selected) ?? loaded?.suppliers.find((x) => x.id === selected);
  // A record can name a supplier the field no longer offers (archived): its name has to be fetched before it can be shown.
  const missing = !!selected && !suppliers.some((x) => x.id === selected);

  function load() {
    loadSupplierPickerData().then(setData, () => setData({ ok: false, error: t.common.somethingWentWrong("suppliers.picker") }));
  }
  useEffect(() => {
    if (missing) loadSupplierPickerData().then(setData, () => undefined);
  }, [missing]);

  // An uncontrolled field goes back to where it started when its form is reset, as a <select> would.
  useEffect(() => {
    const form = root.current?.closest("form");
    const reset = () => setOwn(defaultValue);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function pick(id: string) {
    setOwn(id);
    onChange?.(id);
    close();
  }

  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault(); // never posts the form from the search box
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...(root.current?.querySelectorAll<HTMLElement>("[data-picker-item]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = items[e.key === "ArrowDown" ? at + 1 : at <= 0 ? 0 : at - 1];
    e.preventDefault();
    next?.focus();
  }

  const favourites = new Set(loaded?.favourites ?? []);
  const short = new Set([...favourites, ...alwaysShow]);
  const favouriteList = suppliers.filter((x) => short.has(x.id));
  const showAll = all || favouriteList.length === 0;
  const listed = showAll ? suppliers.filter((x) => matchesName(x.name, query)) : favouriteList;
  const groups = !loaded ? [] : flat ? [{ id: "all", label: "", suppliers: listed }] : groupByType(listed, loaded.types, loaded.typeIds, s.other);
  // The supplier on the record, when the list on show would not otherwise hold it.
  const pinned = chosen && (showAll ? !suppliers.some((x) => x.id === chosen.id) : !short.has(chosen.id)) ? chosen : null;

  const row = (x: PickerSupplier) => (
    <li key={x.id} className="flex items-center gap-1">
      <button
        type="button"
        data-picker-item
        data-supplier-id={x.id}
        aria-current={x.id === selected || undefined}
        onClick={() => pick(x.id)}
        className={`min-h-11 min-w-0 flex-1 break-words rounded px-2 text-left text-sm text-foreground hover:bg-surface-hover ${x.id === selected ? "font-semibold" : ""}`}
      >
        {x.name}
      </button>
      {canStar && loaded && (
        <SupplierStar
          supplier={x}
          favourite={favourites.has(x.id)}
          onChanged={(on) => {
            // Keep the full list in view: the row would otherwise vanish from under the finger.
            if (showAll) setAll(true);
            setData({ ...loaded, favourites: on ? [...loaded.favourites, x.id] : loaded.favourites.filter((id) => id !== x.id) });
          }}
        />
      )}
    </li>
  );

  return (
    <div ref={root} onKeyDown={keys} className="flex min-w-0 max-w-full flex-col gap-1 font-normal">
      {name && !required && <input type="hidden" name={name} value={selected} />}
      {name && required && (
        // A hidden or read-only input is never validated: this one is kept out of sight and out of the tab order; the browser points at it when the form is refused.
        <input name={name} value={selected} required tabIndex={-1} aria-hidden="true" onChange={() => undefined} className="sr-only" />
      )}
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        data-supplier-picker={fieldName ?? name ?? ""}
        aria-label={`${label}: ${chosen?.name ?? emptyLabel}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (!open) {
            setAll(false);
            setQuery("");
            load();
          }
          setOpen(!open);
        }}
        className={`flex min-h-11 w-full items-center justify-between gap-2 text-left disabled:opacity-60 md:min-h-0 ${className}`}
      >
        <span className="min-w-0 truncate">{chosen?.name ?? emptyLabel}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
      </button>
      {open && (
        <div id={panelId} role="group" aria-label={label} className="flex max-h-96 w-full min-w-0 flex-col gap-2 overflow-y-auto rounded border border-border bg-background p-2 sm:relative sm:z-10 sm:min-w-72">
          {data === null && <p role="status" className="text-sm text-muted">{s.loading}</p>}
          {data && !data.ok && <p role="alert" className="text-sm text-danger">{data.error}</p>}
          {data && showAll && (
            <input type="search" data-picker-item autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={s.search} aria-label={s.search} className="min-h-11 w-full rounded border border-border bg-background px-2 text-sm text-foreground" />
          )}
          <button type="button" data-picker-item aria-current={!selected || undefined} onClick={() => pick("")} className="min-h-11 rounded px-2 text-left text-sm text-muted hover:bg-surface-hover">
            {emptyLabel}
          </button>
          {pinned && <ul>{row(pinned)}</ul>}
          {loaded &&
            groups.map((g) => (
              <div key={g.id}>
                {g.label && <p className="px-2 text-xs font-semibold uppercase text-muted">{g.label}</p>}
                <ul>{g.suppliers.map(row)}</ul>
              </div>
            ))}
          {data && !data.ok && <ul>{listed.map(row)}</ul>}
          {data && listed.length === 0 && <p className="px-2 text-sm text-muted">{s.noMatches}</p>}
          {loaded && !showAll && (
            <button type="button" data-picker-item data-picker-more onClick={() => setAll(true)} className="min-h-11 rounded px-2 text-left text-sm font-medium text-primary hover:underline">
              {s.showMore}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
