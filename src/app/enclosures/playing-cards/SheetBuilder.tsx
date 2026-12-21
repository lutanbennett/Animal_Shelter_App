"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { SHEET, pairingList, type PlayingCard } from "@/lib/tags/playing-card";
import { CardFace, type FaceLabels } from "./CardFace";

const SHEET_ID = "playing-card-sheet";

/** Only the sheet prints: everything else on the page is taken out of the layout, so there are no blank pages after it. */
const PRINT_CSS = `
#${SHEET_ID} { display: none; }
@media print {
  @page { size: A4 portrait; margin: ${SHEET.margin}mm; }
  :root { color-scheme: light !important; }
  html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; min-height: 0 !important; height: auto !important; }
  body > *:not(#${SHEET_ID}) { display: none !important; }
  #${SHEET_ID} { display: block !important; }
  #${SHEET_ID} * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

const never = () => () => {};

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Pick residents and a photo for each; the sheet and the chip list are both made from `chosen`, so they cannot disagree on order. */
export function SheetBuilder({ residents, tagOrigin, labels }: { residents: PlayingCard[]; tagOrigin: string | null; labels: FaceLabels }) {
  const { t, shelterNames } = useI18n();
  const p = t.playingCards;
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [photoFor, setPhotoFor] = useState<Record<string, string>>({});
  const [tooLong, setTooLong] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const preview = useRef<HTMLDivElement>(null);

  const chosen = residents.filter((r) => picked.has(r.id));
  const q = search.trim().toLowerCase();
  const matches = (r: PlayingCard) => [r.name, r.thaiName ?? "", r.code].some((v) => v.toLowerCase().includes(q));
  // Only animals with a photo that can be printed are listed; the rest are counted, never dropped silently.
  const listed = residents.filter((r) => r.photos.length > 0 && (!q || matches(r)));
  const hidden = residents.filter((r) => r.photos.length === 0);
  const hiddenMatches = q ? hidden.filter(matches) : [];
  const photoOf = (r: PlayingCard) => photoFor[r.id] ?? r.photos[0] ?? null;
  const pages = Array.from({ length: Math.ceil(chosen.length / SHEET.perPage) }, (_, i) => chosen.slice(i * SHEET.perPage, (i + 1) * SHEET.perPage));

  // A face is a fixed size, so words that do not fit are cut off. Say which, from the drawn card: the observer reports each
  // card once as it starts watching it, which is all a new selection needs.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const over = new Set<string>();
      preview.current?.querySelectorAll<HTMLElement>("[data-playing-card]").forEach((card) => {
        const text = card.querySelector<HTMLElement>("[data-card-text]");
        if (text && text.scrollHeight > text.clientHeight + 1) over.add(card.dataset.playingCard!);
      });
      setTooLong(over);
    });
    preview.current?.querySelectorAll("[data-card-text]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [picked]);

  function toggle(id: string) {
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function print() {
    setBusy(true);
    const images = [...document.querySelectorAll<HTMLImageElement>(`#${SHEET_ID} img`)];
    await Promise.all(images.map((img) => img.decode().catch(() => {})));
    setBusy(false);
    window.print();
  }

  const button = "min-h-11 rounded border border-border px-4 py-2 text-sm font-medium disabled:opacity-50";
  return (
    <div className="flex flex-col gap-4">
      <style>{PRINT_CSS}</style>

      <label className="flex max-w-md flex-col gap-1 text-sm">
        {p.search}
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className="min-h-11 rounded border border-border bg-background px-3" />
      </label>
      <ul className="max-h-72 max-w-md overflow-y-auto rounded border border-border">
        {listed.map((r) => (
          <li key={r.id}>
            <label className="flex min-h-11 items-center gap-3 px-3 text-sm">
              <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
              <span>
                {r.name}
                {r.thaiName ? ` (${r.thaiName})` : ""} <span className="text-muted">{r.code}</span>
              </span>
            </label>
          </li>
        ))}
        {listed.length === 0 && <li className="px-3 py-2 text-sm text-muted">{p.none}</li>}
      </ul>
      {hiddenMatches.length > 0 && <p role="status" className="max-w-md text-sm text-danger">{p.hiddenMatch(hiddenMatches.map((r) => r.name).join(", "))}</p>}
      {hidden.length > 0 && <p className="max-w-md text-sm text-muted">{p.hiddenCount(hidden.length)}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <span role="status" className="text-sm">
          {p.chosen} {chosen.length} · {p.sheets} {pages.length}
        </span>
        {chosen.length > 0 && (
          <button type="button" className={button} onClick={() => setPicked(new Set())}>
            {p.clear}
          </button>
        )}
        <button type="button" className={button} disabled={busy || chosen.length === 0} onClick={print}>
          {busy ? p.preparing : p.print}
        </button>
        <button
          type="button"
          className={button}
          disabled={chosen.length === 0}
          onClick={() => save("playing-card-chip-list.txt", pairingList(chosen, tagOrigin ?? window.location.origin, shelterNames.displayName))}
        >
          {p.chipList}
        </button>
      </div>
      {chosen.length > 0 && <p className="max-w-prose text-sm text-muted">{p.printHint}</p>}

      <div ref={preview} className="flex flex-col gap-4">
        {chosen.map((r) => (
          <section key={r.id} className="flex flex-col gap-2 border-t border-border pt-3">
            <div className="overflow-x-auto">
              <div className="w-fit border border-border">
                <CardFace card={r} photo={photoOf(r)} labels={labels} />
              </div>
            </div>
            {r.photos.length === 0 && <p className="text-sm text-danger">{p.noPhoto}</p>}
            {r.photos.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label={`${p.choosePhoto}: ${r.name}`}>
                {r.photos.map((id, i) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={photoOf(r) === id}
                    aria-label={`${p.choosePhoto} ${i + 1}`}
                    onClick={() => setPhotoFor((old) => ({ ...old, [r.id]: id }))}
                    className={`rounded border-2 ${photoOf(r) === id ? "border-primary" : "border-transparent"}`}
                  >
                    <img src={driveImageUrl(id, 160)} alt="" loading="lazy" className="h-16 w-16 rounded object-cover" />
                  </button>
                ))}
              </div>
            )}
            {!r.description.en && !r.description.th && <p className="text-sm text-muted">{p.noDescription}</p>}
            {r.description.en && !r.description.th && <p className="text-sm text-danger">{p.englishOnly}</p>}
            {r.description.th && !r.description.en && <p className="text-sm text-danger">{p.thaiOnly}</p>}
            {!r.thaiName && <p className="text-sm text-muted">{p.noThaiName}</p>}
            {tooLong.has(r.code) && <p className="text-sm text-danger">{p.tooLong}</p>}
          </section>
        ))}
      </div>

      {mounted &&
        createPortal(
          <div id={SHEET_ID} aria-hidden>
            {pages.map((page, i) => (
              <div
                key={i}
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(2, ${SHEET.cardW}mm)`,
                  gridAutoRows: `${SHEET.cardH}mm`,
                  columnGap: `${SHEET.gutter}mm`,
                  rowGap: `${SHEET.rowGap}mm`,
                  justifyContent: "center",
                  breakAfter: i < pages.length - 1 ? "page" : "auto",
                }}
              >
                {page.map((r) => (
                  <div key={r.id} style={{ outline: "0.1mm solid #999" }}>
                    <CardFace card={r} photo={photoOf(r)} labels={labels} />
                  </div>
                ))}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
