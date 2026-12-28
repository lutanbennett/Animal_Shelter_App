"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useConfirm } from "@/components/ConfirmProvider";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useWriteCall, useWriteForm } from "@/lib/use-write-form";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { runUploadAction } from "@/lib/uploads/run-upload-action";
import type { FriendChoice, ShopLinkRow } from "@/lib/shop/shop-links";
import {
  deleteShopLink,
  moveShopLink,
  removeShopPhoto,
  saveShopLink,
  setShopLinkShown,
  uploadShopPhotoAction,
} from "./actions";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * Settings → Shop for the shelter: the entries /shop shows (0285). Every control is drawn only
 * when `canEdit` is true, which the page reads from can(perms, "shop.manage", "edit") - the same
 * activity every action asks - and which defaults to false, so a caller that forgets offers nothing.
 * Reading the list needs only shop.manage at read.
 */
export function ShopLinksEditor({
  rows,
  friends,
  canEdit = false,
}: {
  rows: ShopLinkRow[];
  friends: FriendChoice[];
  canEdit?: boolean;
}) {
  const { t } = useI18n();
  const m = t.shop.manage;
  return (
    <div className="flex flex-col gap-6">
      {rows.length === 0 && <p className="rounded border border-border px-4 py-6 text-center text-sm text-muted">{m.empty}</p>}
      <ul className="flex flex-col gap-4">
        {rows.map((row, index) => (
          <li key={row.id} className="rounded border border-border bg-surface p-4">
            <EntryCard row={row} isFirst={index === 0} isLast={index === rows.length - 1} canEdit={canEdit} />
          </li>
        ))}
      </ul>

      {canEdit && (
        <>
          <section className="rounded border border-dashed border-border p-4">
            <h2 className="mb-3 text-base font-semibold text-foreground">{m.addShopHeading}</h2>
            <EntryForm row={null} />
          </section>
          <section className="rounded border border-dashed border-border p-4">
            <h2 className="mb-3 text-base font-semibold text-foreground">{m.addFriendHeading}</h2>
            {friends.length === 0 ? <p className="text-sm text-muted">{m.noFriendsToAdd}</p> : <EntryForm row={null} friends={friends} />}
          </section>
        </>
      )}
    </div>
  );
}

function EntryCard({ row, isFirst, isLast, canEdit }: { row: ShopLinkRow; isFirst: boolean; isLast: boolean; canEdit: boolean }) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const m = t.shop.manage;
  const [pending, startTransition] = useTransition();
  // ONE useWriteCall PER ACTION, never shared: an id kept from an unknown press
  // and then sent to another action is refused outright by claim_write_request()
  // (0292). Move up and Move down are the SAME action, so they share one.
  const writeMove = useWriteCall();
  const writeShown = useWriteCall();
  const writeDelete = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const name = row.friend?.name ?? row.title ?? "";

  function run(action: () => Promise<{ ok: boolean } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok && "error" in result) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-semibold text-foreground">
          {name}
          {row.friend_id && <span className="ml-2 text-xs font-medium text-muted">{t.shop.friendBadge}</span>}
        </h2>
        <span className={`rounded px-2 py-1 text-xs font-medium text-foreground ${row.shown ? "bg-success/15" : "bg-warning/15"}`}>
          {row.shown ? m.shown : m.hidden}
        </span>
        {canEdit && (
          <>
            <ActionButton compact icon={ACTION_ICONS.moveUp} disabled={pending || isFirst} onClick={() => run(() => writeMove((requestId) => moveShopLink(row.id, "up", requestId)))}>
              {m.moveUp}
            </ActionButton>
            <ActionButton compact icon={ACTION_ICONS.moveDown} disabled={pending || isLast} onClick={() => run(() => writeMove((requestId) => moveShopLink(row.id, "down", requestId)))}>
              {m.moveDown}
            </ActionButton>
            <ActionButton
              compact
              icon={row.shown ? ACTION_ICONS.unpublish : ACTION_ICONS.publish}
              disabled={pending}
              onClick={() => run(() => writeShown((requestId) => setShopLinkShown(row.id, !row.shown, requestId)))}
            >
              {row.shown ? m.hide : m.show}
            </ActionButton>
          </>
        )}
      </div>

      {canEdit ? <EntryForm row={row} /> : <ReadOnlyEntry row={row} />}
      {canEdit && !row.friend_id && <PhotoPicture row={row} />}

      {canEdit && (
        <div>
          <ActionButton
            compact
            variant="danger"
            icon={ACTION_ICONS.delete}
            disabled={pending}
            onClick={async () => {
              if (!(await confirm({ body: m.confirmDelete(name) }))) return;
              run(() => writeDelete((requestId) => deleteShopLink(row.id, requestId)));
            }}
          >
            {m.remove}
          </ActionButton>
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function ReadOnlyEntry({ row }: { row: ShopLinkRow }) {
  return (
    <dl className="grid gap-1 text-sm">
      <dd className="break-all text-muted">{row.link_url}</dd>
      {row.note && <dd className="text-foreground">{row.note}</dd>}
      {row.price_hint && <dd className="text-muted">{row.price_hint}</dd>}
    </dl>
  );
}

/** The fields of an entry. `row` null = adding; `friends` set = adding a Shelter Friend. */
function EntryForm({ row, friends }: { row: ShopLinkRow | null; friends?: FriendChoice[] }) {
  const { t } = useI18n();
  const m = t.shop.manage;
  // useWriteForm, not useKeptForm: this save is wrapped (Pi failover (D)).
  const [state, onSubmit, pending] = useWriteForm(saveShopLink, undefined);
  const isFriend = !!friends || !!row?.friend_id;
  const storage = usePhotoStorage();
  // A NEW shop needs a photo, so with no photo storage its form cannot be completed: disable it and say why (#nodoc t3).
  const needsStorage = !row && !isFriend;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <fieldset disabled={needsStorage && !storage.usable} className="flex flex-col gap-3">
      {needsStorage && <PhotoStorageNotice />}
      {row && <input type="hidden" name="id" value={row.id} />}
      {friends && (
        <label className="flex max-w-sm flex-col gap-1 text-sm font-medium text-muted">
          {m.friendPick}
          <select name="friend_id" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              {m.friendPickPlaceholder}
            </option>
            {friends.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <span className="text-xs font-normal">{m.friendNote}</span>
        </label>
      )}
      {!isFriend && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {m.name}
          <input name="title" required defaultValue={row?.title ?? ""} className={inputClass} />
        </label>
      )}
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {m.link}
        <input name="link_url" type="url" inputMode="url" required defaultValue={row?.link_url ?? ""} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {m.note}
        <input name="note" defaultValue={row?.note ?? ""} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {m.price}
        <input name="price_hint" defaultValue={row?.price_hint ?? ""} className={inputClass} />
      </label>
      {needsStorage && (
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {m.photoNewLabel}
          <input name="file" type="file" accept="image/*" required className="text-sm text-foreground" />
        </label>
      )}
      {row && !isFriend && !row.photo_drive_file_id && <p className="text-sm text-muted">{m.photoMissingNote}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <ActionButton type="submit" variant="primary" icon={row ? ACTION_ICONS.save : ACTION_ICONS.add} disabled={pending}>
          {row ? m.save : m.add}
        </ActionButton>
        {state && !state.ok && <p className="text-sm text-danger">{state.error}</p>}
        {state && state.ok && <p className="text-sm text-success">{state.success}</p>}
      </div>
      </fieldset>
    </form>
  );
}

function PhotoPicture({ row }: { row: ShopLinkRow }) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const confirm = useConfirm();
  const m = t.shop.manage;
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const writeUpload = useWriteCall();
  const writeRemovePhoto = useWriteCall();

  function handleFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const formData = new FormData();
    formData.append("id", row.id);
    startTransition(async () => {
      const photo = await shrinkPhoto(file);
      formData.append("file", photo);
      // The upload builds its own FormData, so the request id is put in by hand
      // rather than by useWriteForm. set(), not append(), so a retry of the same
      // attempt does not send two ids.
      const result = await writeUpload((requestId) => {
        formData.set(WRITE_REQUEST_FIELD, requestId);
        return runUploadAction(photo, t.admin.website.errors, () => uploadShopPhotoAction(formData));
      });
      if (result && "error" in result) setMessage({ type: "error", text: result.error });
      else setMessage({ type: "success", text: m.photoUpdated });
    });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <h3 className="text-sm font-semibold text-foreground">{m.photo}</h3>
      {row.photo_drive_file_id && (
        <Image
          src={driveImageUrl(row.photo_drive_file_id, 400)}
          alt={row.title ?? ""}
          width={160}
          height={160}
          unoptimized
          className="h-40 w-40 rounded border border-border bg-white object-contain"
        />
      )}
      <div className="flex flex-wrap gap-3">
        <ActionButton compact icon={ACTION_ICONS.uploadImage} disabled={!storage.usable || pending} onClick={() => inputRef.current?.click()}>
          {m.photo}
        </ActionButton>
        {row.photo_drive_file_id && (
          <ActionButton
            compact
            variant="danger"
            icon={ACTION_ICONS.removeImage}
            disabled={pending}
            onClick={async () => {
              if (!(await confirm({ body: m.removePhoto }))) return;
              startTransition(async () => {
                const result = await writeRemovePhoto((requestId) => removeShopPhoto(row.id, requestId));
                if (!result.ok) setMessage({ type: "error", text: result.error });
              });
            }}
          >
            {m.removePhoto}
          </ActionButton>
        )}
        <PhotoStorageNotice />
        <input disabled={!storage.usable}
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {message && <p className={`text-sm ${message.type === "error" ? "text-danger" : "text-success"}`}>{message.text}</p>}
    </div>
  );
}
