"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useConfirm } from "@/components/ConfirmProvider";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { WRITE_REQUEST_FIELD } from "@/lib/write-requests";
import { PendingPuppy } from "@/components/PuppyLoader";
import { MAX_LOGO_BYTES } from "@/lib/uploads/limits";
import { runUploadAction } from "@/lib/uploads/run-upload-action";
import { removeShelterLogo, uploadShelterLogo } from "./actions";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

export function ShelterLogo({
  logoDriveFileId,
  canChange = false,
}: {
  logoDriveFileId: string | null;
  /** can(perms, "website.gallery"), the activity uploadShelterLogo / removeShelterLogo ask. Off unless the caller says so. */
  canChange?: boolean;
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const confirm = useConfirm();
  const [isPending, startTransition] = useTransition();
  // One per action: an id kept from an unknown save and sent to another action is refused by claim_write_request().
  const saveUpload = useWriteCall();
  const saveRemove = useWriteCall();
  const [message, setMessage] = useState<
    { type: "error" | "success"; text: string } | null
  >(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    startTransition(async () => {
      const photo = await shrinkPhoto(file);
      if (photo.size > MAX_LOGO_BYTES) {
        setMessage({ type: "error", text: t.admin.website.logo.tooLarge });
        return;
      }
      const formData = new FormData();
      formData.append("file", photo);
      const result = await runUploadAction(photo, t.admin.website.errors, () =>
        saveUpload((requestId) => {
          formData.set(WRITE_REQUEST_FIELD, requestId);
          return uploadShelterLogo(formData);
        }),
      );
      if (result && "error" in result) {
        setMessage({ type: "error", text: result.error });
      } else {
        setMessage({ type: "success", text: t.admin.website.logo.updated });
      }
    });
  }

  async function handleRemove() {
    if (!await confirm({ body: t.admin.website.logo.removeConfirm })) return;
    setMessage(null);
    startTransition(async () => {
      const result = await saveRemove((requestId) => removeShelterLogo(requestId));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">
          {t.admin.website.logo.heading}
        </h2>
        <p className="text-sm text-muted">{t.admin.website.logo.subtitle}</p>
      </div>

      <div className="relative h-24 w-24 overflow-hidden rounded border border-border bg-background">
        {logoDriveFileId ? (
          <Image
            src={driveImageUrl(logoDriveFileId)}
            alt={t.admin.website.logo.alt}
            fill
            sizes="96px"
            className="object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted">
            {t.admin.website.logo.noLogo}
          </div>
        )}
      </div>

      {canChange && (
      <div className="flex items-center gap-3">
        <ActionButton icon={ACTION_ICONS.uploadImage} disabled={!storage.usable || isPending} onClick={() => inputRef.current?.click()}>
          {isPending && <PendingPuppy />}
          {isPending ? t.common.uploading : logoDriveFileId ? t.admin.website.logo.replace : t.admin.website.logo.upload}
        </ActionButton>
        {logoDriveFileId && (
          <ActionButton variant="danger" icon={ACTION_ICONS.removeImage} disabled={isPending} onClick={handleRemove}>
            {t.admin.website.logo.remove}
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
      )}

      {message && (
        <p
          className={`text-sm ${
            message.type === "error" ? "text-danger" : "text-success"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
