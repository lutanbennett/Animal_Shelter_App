"use client";

import { useState, useSyncExternalStore } from "react";
import { buildIconSvg, type IconStyle } from "@/lib/home-icons/svg";
import { iconFileStem, type CatalogueIcon } from "@/lib/home-icons/catalogue-shared";

type Labels = Record<
  "styleLabel" | "dark" | "light" | "nameLabel" | "withName" | "iconOnly" | "save" | "copy" | "copied" | "searchLabel" | "searchPlaceholder" | "searchClear" | "searchNone",
  string
>;

/** Draw the SVG onto a canvas at `size` px and hand back a PNG. */
function toPng(svg: string, size: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      c.getContext("2d")!.drawImage(img, 0, 0, size, size);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png");
    };
    img.onerror = () => reject(new Error("svg"));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}

async function save(icon: CatalogueIcon, style: IconStyle, showName: boolean) {
  const size = 1024;
  const svg = buildIconSvg({ inner: icon.inner, label: icon.label, showName, style, size });
  const blob = await toPng(svg, size);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${iconFileStem(icon.label)} ${style}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

export function IconLibrary({ icons, labels: h }: { icons: CatalogueIcon[]; labels: Labels }) {
  const [style, setStyle] = useState<IconStyle>("dark");
  const [showName, setShowName] = useState(true);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  // "" on the server and while hydrating, the site address after, so the two renders agree.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const needle = query.trim().toLocaleLowerCase();
  const shown = needle ? icons.filter((i) => i.label.toLocaleLowerCase().includes(needle)) : icons;

  const pill = (on: boolean) =>
    `rounded border px-3 py-1.5 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"}`;

  const action = "min-h-11 w-full rounded border border-border px-2 py-1";

  return (
    <>
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2" role="group" aria-label={h.styleLabel}>
          <button type="button" className={pill(style === "dark")} onClick={() => setStyle("dark")}>{h.dark}</button>
          <button type="button" className={pill(style === "light")} onClick={() => setStyle("light")}>{h.light}</button>
        </div>
        <div className="flex items-center gap-2" role="group" aria-label={h.nameLabel}>
          <button type="button" className={pill(showName)} onClick={() => setShowName(true)}>{h.withName}</button>
          <button type="button" className={pill(!showName)} onClick={() => setShowName(false)}>{h.iconOnly}</button>
        </div>
      </div>
      <div className="flex max-w-md items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={h.searchLabel}
          placeholder={h.searchPlaceholder}
          className="min-w-0 flex-1 rounded border border-border bg-surface px-3 py-1.5 text-sm text-foreground"
        />
        {query && (
          <button type="button" className="rounded border border-border px-3 py-1.5 text-sm" onClick={() => setQuery("")}>{h.searchClear}</button>
        )}
      </div>
      {shown.length === 0 && <p className="text-sm text-muted" role="status">{h.searchNone}</p>}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        {shown.map((icon) => {
          const preview = buildIconSvg({ inner: icon.inner, label: icon.label, showName, style, size: 180 });
          const url = origin + icon.path;
          return (
            <li key={icon.path} className="flex flex-col items-center gap-2 rounded-lg border border-border bg-surface p-2 text-center">
              <img
                alt={icon.label}
                width={72}
                height={72}
                className="rounded-[16px]"
                src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(preview)}
              />
              <p className="text-sm font-medium text-foreground">{icon.label}</p>
              <div className="mt-auto flex w-full flex-col gap-2 text-sm">
                <button type="button" className={action} onClick={() => save(icon, style, showName)}>{h.save}</button>
                <button
                  type="button"
                  className={action}
                  onClick={async () => {
                    await navigator.clipboard.writeText(url).catch(() => {});
                    setCopied(icon.path);
                  }}
                >
                  {copied === icon.path ? h.copied : h.copy}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
