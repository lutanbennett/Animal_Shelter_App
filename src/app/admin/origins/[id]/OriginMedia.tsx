"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { newWriteRequestId } from "@/lib/write-requests";
import { uploadOriginVideo } from "@/lib/uploads/resumable-video";
import { removeOriginMedia } from "../actions";

export type OriginMediaItem = { id: string; drive_file_id: string; file_name: string | null; media_kind: string; approval: "public_ok" | "private_only" | null };

/** An origin's photos and videos. Add and Remove are drawn only when canEdit (reference.origins Edit, what the routes and policies ask). */
export function OriginMedia({ originId, items, canEdit }: { originId: string; items: OriginMediaItem[]; canEdit: boolean }) {
  const { t } = useI18n();
  const m = t.admin.origins.media;
  const router = useRouter();
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function addPhoto(file: File) {
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", await shrinkPhoto(file));
      const res = await fetch(`/api/origins/${originId}/photos`, { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(json.error ?? t.photos.uploader.networkError);
    } catch {
      setError(t.photos.uploader.networkError);
    }
    setBusy(false);
    router.refresh();
  }

  async function addVideo(file: File) {
    setBusy(true);
    setError(null);
    setPercent(0);
    const result = await uploadOriginVideo(t, originId, file, setPercent, () => {});
    if (result.error) setError(result.error);
    setPercent(null);
    setBusy(false);
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm(m.removeConfirm)) return;
    const result = await removeOriginMedia(originId, id, newWriteRequestId());
    if (!result.ok) setError(result.error);
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-foreground">{m.title}</h2>
      <p className="text-sm text-muted">{m.note}</p>
      {canEdit && (
        <div className="flex flex-wrap gap-3">
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addPhoto(f); }} />
          <input ref={videoInput} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addVideo(f); }} />
          <ActionButton icon={ACTION_ICONS.add} disabled={busy} onClick={() => photoInput.current?.click()}>{m.addPhoto}</ActionButton>
          <ActionButton icon={ACTION_ICONS.add} disabled={busy} onClick={() => videoInput.current?.click()}>{m.addVideo}</ActionButton>
        </div>
      )}
      {busy && <p className="text-sm text-muted">{m.uploading}{percent !== null ? ` ${Math.round(percent)}%` : ""}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
      {items.length === 0 && <p className="text-sm text-muted">{m.empty}</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <li key={item.id} className="flex flex-col gap-2 rounded border border-border bg-surface p-2">
            {item.media_kind === "video" ? (
              <video src={videoUrl(item.drive_file_id)} poster={driveImageUrl(item.drive_file_id, 400)} controls playsInline preload="none" className="w-full rounded bg-black" />
            ) : (
              <img src={driveImageUrl(item.drive_file_id, 400)} alt={item.file_name ?? ""} className="w-full rounded" />
            )}
            <p className="text-sm text-muted">{item.approval === "public_ok" ? m.onWebsite : item.approval === "private_only" ? m.keptPrivate : m.waiting}</p>
            {canEdit && (
              <ActionButton compact variant="danger" icon={ACTION_ICONS.delete} onClick={() => void remove(item.id)}>{m.remove}</ActionButton>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
