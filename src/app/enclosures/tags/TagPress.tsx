"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { outlineName, sheetSvg, tagFileName, tagSvg, tagsCsv, tagsFor, typingList, type NameFont } from "@/lib/tags/kennel-tag";
import { zipStore } from "@/lib/tags/zip";

/** The font and fontkit are a few hundred KB, so they load when a download is first asked for. */
async function loadFont(): Promise<NameFont> {
  const [fontkit, { NOTO_SANS_THAI_REGULAR }] = await Promise.all([
    import("fontkit"),
    import("@/lib/archive/fonts/noto-sans-thai-regular"),
  ]);
  const binary = atob(NOTO_SANS_THAI_REGULAR.split(",")[1]);
  return fontkit.create(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

function save(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Draws the files in the browser: hundreds of outlined SVGs in one server request would not fit the Worker's CPU limit.
 * It is given only what the page already read under the reader's own cards.
 */
export function TagPress({ enclosures, tagOrigin, zoneName }: { enclosures: { name: string; short_code: string }[]; tagOrigin: string | null; zoneName?: string | null }) {
  const { t, shelterNames } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tooLong, setTooLong] = useState<string[]>([]);

  const suffix = zoneName ? `-${zoneName.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "")}` : "";

  async function press(what: "sheet" | "all") {
    setBusy(true);
    setFailed(false);
    try {
      const origin = tagOrigin ?? window.location.origin;
      const tags = tagsFor(enclosures, origin);
      const font = await loadFont();
      await new Promise((resolve) => setTimeout(resolve, 0)); // let "Preparing" paint before the drawing blocks
      setTooLong(tags.filter((tag) => !outlineName(font, tag.name, { cx: 50, y: 18 }).fits).map((tag) => `${tag.code} ${tag.name}`));
      const sheet = sheetSvg(tags, { font });
      if (what === "sheet") {
        save(`enclosure-tags-sheet${suffix}.svg`, sheet, "image/svg+xml");
      } else {
        const files = [
          { name: "sheet.svg", text: sheet },
          { name: "tags.csv", text: tagsCsv(tags) },
          { name: "typing-list.txt", text: typingList(tags, { origin, shelterName: shelterNames.displayName }) },
          ...tags.map((tag) => ({ name: `tags/${tagFileName(tag)}`, text: tagSvg(tag, undefined, font) })),
        ];
        save(`enclosure-tags${suffix}.zip`, zipStore(files), "application/zip");
      }
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const button = "min-h-11 rounded border border-border px-4 py-2 text-sm font-medium disabled:opacity-50";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" className={button} disabled={busy} onClick={() => press("sheet")}>
          {t.enclosures.tagsDownloadSheet}
        </button>
        <button type="button" className={button} disabled={busy} onClick={() => press("all")}>
          {t.enclosures.tagsDownloadAll}
        </button>
      </div>
      <p role="status" className="text-sm text-muted">
        {busy ? t.enclosures.tagsPreparing : ""}
      </p>
      {failed && <p className="text-sm text-danger">{t.enclosures.tagsFailed}</p>}
      {tooLong.length > 0 && (
        <p className="text-sm text-danger">
          {t.enclosures.tagsTooLong} {tooLong.join(", ")}
        </p>
      )}
    </div>
  );
}
