"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import Link from "@/components/Link";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ConfirmProvider";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { runUploadAction } from "@/lib/uploads/run-upload-action";
import { useWriteCall } from "@/lib/use-write-form";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import type { MirrorPage, MirrorSlot } from "@/lib/site/product-mirror";
import { deleteProductContent, removeProductPhoto, saveProductContent, uploadProductPhoto } from "./actions";

type Lang = "en" | "th";
type Msg = { ok: boolean; text: string };

const btn = "min-h-11 rounded border border-border bg-surface px-3 py-1 text-sm font-medium text-foreground hover:text-primary disabled:opacity-50 md:min-h-9";
const primary = "min-h-11 rounded bg-primary px-4 py-1 text-sm font-medium !text-white hover:opacity-90 disabled:opacity-50 md:min-h-9";
const idOf = (page: string, key: string) => `${page}\u0000${key}`;

/** How a line is drawn follows the last part of its key, so the page reads like the page: a heading is big, a kicker is small. */
function style(role: string): string {
  if (role === "heading" || role === "title") return "text-3xl font-semibold";
  if (role === "kicker") return "text-sm font-medium uppercase tracking-wide text-primary";
  if (role === "name" || role === "q") return "text-lg font-semibold";
  if (["lead", "story", "text", "a", "body", "joinText", "also"].includes(role)) return "text-lg";
  if (role === "searchTitle" || role === "metaDescription" || role === "description") return "text-sm text-muted";
  return "text-base";
}

const rowsFor = (s: string) => Math.min(14, Math.max(1, Math.ceil(s.length / 70) + (s.match(/\n/g)?.length ?? 0)));

/**
 * The product pages, as they look, editable where they appear (#pcedt). One page at a time, in one language at a time; the line a
 * visitor would read is what is shown (the saved row, else the app's own wording), and changing it saves a row holding BOTH
 * languages, so editing the English of a line never takes the Thai away from its own wording (docs/decisions/2026-12-02-content-mirror.md).
 */
export function ProductContentMirror({ pages, canWrite, stepUpPath }: { pages: MirrorPage[]; canWrite: boolean; stepUpPath: string }) {
  const { t, locale } = useI18n();
  const c = t.admin.productAdmin.content;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const saveCall = useWriteCall();
  const deleteCall = useWriteCall();
  const photoCall = useWriteCall();
  const removeCall = useWriteCall();
  const [pageId, setPageId] = useState(pages[0]?.id ?? "home");
  const [lang, setLang] = useState<Lang>(locale === "th" ? "th" : "en");
  const [drafts, setDrafts] = useState<Record<string, Partial<Record<Lang, string>>>>({});
  const [msg, setMsg] = useState<Msg | null>(null);
  const [slotMsg, setSlotMsg] = useState<Record<string, Msg>>({});
  const page = pages.find((p) => p.id === pageId) ?? pages[0];

  const labelOf = (p: MirrorPage) => (p.kind === "home" ? c.pageHome : p.kind === "cooper" ? c.pageCooper : p.slots.find((s) => s.role === "kicker")?.[lang] || p.slug || p.id);
  const valueOf = (p: MirrorPage, s: MirrorSlot, l: Lang) => drafts[idOf(p.id, s.key)]?.[l] ?? s[l];
  const isDirty = (p: MirrorPage, s: MirrorSlot, l: Lang) => {
    const v = drafts[idOf(p.id, s.key)]?.[l];
    return v !== undefined && v !== s[l];
  };

  const changed = pages.flatMap((p) => p.slots.filter((s) => isDirty(p, s, "en") || isDirty(p, s, "th")).map((s) => ({ p, s })));

  // A row always carries both languages: the one not being edited keeps what is shown for it now. A Thai that was never written stays unwritten.
  const bothOf = (p: MirrorPage, s: MirrorSlot) => ({ en: valueOf(p, s, "en"), th: s.thFallsBack && drafts[idOf(p.id, s.key)]?.th === undefined ? "" : valueOf(p, s, "th") });

  function edit(p: MirrorPage, s: MirrorSlot, value: string) {
    setMsg(null);
    setDrafts((d) => ({ ...d, [idOf(p.id, s.key)]: { ...d[idOf(p.id, s.key)], [lang]: value } }));
  }

  function save() {
    setMsg(null);
    const lines = changed.map(({ p, s }) => ({ page: p.id, key: s.key, ...bothOf(p, s) }));
    startTransition(async () => {
      const result = await saveCall((id) => saveProductContent(lines, id));
      if (!result.ok) return setMsg({ ok: false, text: result.error ?? t.common.somethingWentWrong });
      setDrafts({});
      setMsg({ ok: true, text: c.saved("count" in result ? result.count : lines.length) });
      router.refresh();
    });
  }

  async function revert(p: MirrorPage, s: MirrorSlot) {
    if (!(await confirm({ body: c.revertConfirm }))) return;
    startTransition(async () => {
      const result = await deleteCall((id) => deleteProductContent(p.id, s.key, id));
      setSlotMsg((m) => ({ ...m, [idOf(p.id, s.key)]: result.ok ? { ok: true, text: "" } : { ok: false, text: result.error ?? t.common.somethingWentWrong } }));
      if (result.ok) {
        setDrafts((d) => {
          const n = { ...d };
          delete n[idOf(p.id, s.key)];
          return n;
        });
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-sm text-muted">{c.mirrorIntro}</p>
      {!canWrite && (
        <p className="max-w-prose rounded-lg border border-border bg-surface p-3 text-sm text-foreground">
          {c.needsTwoStep}{" "}
          <Link href={stepUpPath} className="font-medium underline">
            {c.verify}
          </Link>
        </p>
      )}

      <div className="sticky top-0 z-10 flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-foreground">{c.editingIn}</span>
          <div role="group" aria-label={c.editingIn} className="inline-flex overflow-hidden rounded border border-border">
            {(["en", "th"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-11 px-4 text-sm font-medium md:min-h-9 ${lang === l ? "bg-primary !text-white" : "bg-background text-foreground"}`}>
                {l === "en" ? c.english : c.thai}
              </button>
            ))}
          </div>
          {canWrite && (
            <>
              <button type="button" className={primary} disabled={pending || changed.length === 0} onClick={save}>
                {pending ? c.saving : c.save}
              </button>
              <span className="text-sm text-muted" aria-live="polite">
                {changed.length === 0 ? c.nothingChanged : c.changedCount(changed.length)}
              </span>
            </>
          )}
          {msg && <span className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
        </div>
        {lang === "th" && <p className="text-xs text-muted">{c.thaiFromQueue}</p>}
        <nav aria-label={c.title} className="flex flex-wrap gap-2">
          {pages.map((p) => (
            <button key={p.id} type="button" onClick={() => setPageId(p.id)} aria-current={p.id === page.id ? "page" : undefined} className={`min-h-11 rounded border px-3 text-sm md:min-h-9 ${p.id === page.id ? "border-primary bg-primary !text-white" : "border-border bg-background text-foreground"}`}>
              {labelOf(p)}
              {p.kind === "cooper" && !p.live ? ` · ${c.cooperNotLive}` : ""}
            </button>
          ))}
        </nav>
      </div>

      <article className="mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-xl border border-border bg-background p-6" lang={lang} data-page={page.id}>
        {page.kind === "cooper" && (
          <p className={`rounded border border-border bg-surface p-3 text-sm ${page.live ? "text-success" : "text-foreground"}`}>
            {page.live ? c.cooperLive : c.cooperNotLive}
          </p>
        )}
        {page.slots.map((s, i) => {
          const showTrail = s.trail && s.trail !== page.slots[i - 1]?.trail;
          const key = idOf(page.id, s.key);
          return (
            <div key={s.key} className="flex flex-col gap-1">
              {showTrail && <h2 className="mt-4 border-t border-border pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{s.trail}</h2>}
              {s.kind === "photo" ? (
                <PhotoSlot
                  page={page}
                  slot={s}
                  pageLabel={labelOf(page)}
                  both={bothOf(page, s)}
                  alt={valueOf(page, s, lang)}
                  lang={lang}
                  canWrite={canWrite}
                  busy={pending}
                  onAlt={(v) => edit(page, s, v)}
                  photoCall={photoCall}
                  removeCall={removeCall}
                  message={slotMsg[key]}
                  onMessage={(m) => setSlotMsg((x) => ({ ...x, [key]: m }))}
                  refresh={() => router.refresh()}
                />
              ) : (
                <>
                  <textarea
                    className={`w-full resize-y rounded border border-transparent bg-transparent px-1 py-0.5 text-foreground hover:border-border focus:border-primary ${style(s.role)}`}
                    rows={rowsFor(valueOf(page, s, lang))}
                    value={valueOf(page, s, lang)}
                    readOnly={!canWrite || lang === "th"}
                    onChange={(e) => edit(page, s, e.target.value)}
                    name={`${lang}:${page.id}:${s.key}`}
                    aria-label={s.trail ? `${s.trail} · ${s.role}` : s.role}
                    lang={lang}
                  />
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span data-source={s.hasRow ? "saved" : "app"}>{s.hasRow ? c.wordingSaved : c.wordingApp}</span>
                    {isDirty(page, s, lang) && <span className="font-medium text-warning">{c.unsavedLine}</span>}
                    {s.thFallsBack && lang === "en" && <span>{c.thaiFallsBack}</span>}
                    {lang === "th" && s.thStatus && <span data-th-status={s.thStatus}>{t.translations.status[s.thStatus as keyof typeof t.translations.status] ?? s.thStatus}</span>}
                    {canWrite && s.hasRow && (
                      <button type="button" className="font-medium text-danger underline" disabled={pending} onClick={() => revert(page, s)}>
                        {c.revert}
                      </button>
                    )}
                  </div>
                  {slotMsg[key]?.text && <p className="text-sm text-danger">{slotMsg[key].text}</p>}
                </>
              )}
            </div>
          );
        })}
      </article>
    </div>
  );
}

function PhotoSlot({
  page,
  slot,
  pageLabel,
  both,
  alt,
  lang,
  canWrite,
  busy,
  onAlt,
  photoCall,
  removeCall,
  message,
  onMessage,
  refresh,
}: {
  page: MirrorPage;
  slot: MirrorSlot;
  pageLabel: string;
  both: { en: string; th: string };
  alt: string;
  lang: Lang;
  canWrite: boolean;
  busy: boolean;
  onAlt: (v: string) => void;
  photoCall: ReturnType<typeof useWriteCall>;
  removeCall: ReturnType<typeof useWriteCall>;
  message?: Msg;
  onMessage: (m: Msg) => void;
  refresh: () => void;
}) {
  const { t } = useI18n();
  const c = t.admin.productAdmin.content;
  const fileRef = useRef<HTMLInputElement>(null);
  const [working, startWork] = useTransition();

  function upload(file: File | undefined) {
    if (!file) return;
    const fd = new FormData();
    fd.set("page", page.id);
    fd.set("key", slot.key);
    fd.set("en", both.en);
    fd.set("th", both.th);
    startWork(async () => {
      const photo = await shrinkPhoto(file);
      fd.set("file", photo);
      const result = await runUploadAction(photo, t.admin.website.errors, () =>
        photoCall((id) => {
          fd.set(WRITE_REQUEST_FIELD, id);
          return uploadProductPhoto(fd);
        }),
      );
      onMessage(result.ok ? { ok: true, text: "" } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      if (result.ok) refresh();
    });
  }

  function clear() {
    startWork(async () => {
      const result = await removeCall((id) => removeProductPhoto(page.id, slot.key, both.en, both.th, id));
      onMessage(result.ok ? { ok: true, text: "" } : { ok: false, text: result.error ?? t.common.somethingWentWrong });
      if (result.ok) refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2" data-photo={slot.key}>
      <h3 className="text-sm font-semibold text-foreground" data-photo-label>
        {page.kind === "home" ? c.photoBoxHome : page.kind === "cooper" ? c.photoBoxCooper : c.photoBoxFeature(pageLabel)}
      </h3>
      <div className="relative flex aspect-[4/5] w-full max-w-sm items-center justify-center overflow-hidden rounded-xl border border-border bg-surface">
        {slot.driveFileId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={driveImageUrl(slot.driveFileId, 800)} alt={alt} className="h-full w-full object-cover" />
        ) : (
          <span className="px-4 text-center text-sm text-muted">{c.noPhoto}</span>
        )}
      </div>
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} disabled={busy || working} onClick={() => fileRef.current?.click()}>
            {working ? c.uploading : slot.driveFileId ? c.replace : c.upload}
          </button>
          {slot.driveFileId && (
            <button type="button" className={btn} disabled={busy || working} onClick={clear}>
              {c.removePhoto}
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}
      <p className="max-w-prose text-sm text-muted">
        {page.kind === "cooper" ? c.cooperPhotoHelp : page.kind === "home" ? c.photoHomeHelp : c.photoLive} {c.photoOnPage}
      </p>
      <textarea
        className="w-full max-w-sm resize-y rounded border border-transparent bg-transparent px-1 py-0.5 text-sm text-muted hover:border-border focus:border-primary"
        rows={1}
        value={alt}
        readOnly={!canWrite || lang === "th"}
        onChange={(e) => onAlt(e.target.value)}
        name={`${lang}:${page.id}:${slot.key}`}
        aria-label={c.photo}
        lang={lang}
      />
      {message?.text && <p className="text-sm text-danger">{message.text}</p>}
    </div>
  );
}
