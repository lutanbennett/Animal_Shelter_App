"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useConfirm } from "@/components/ConfirmProvider";
import Image from "next/image";
import Link from "@/components/Link";
import { useRef, useState, useTransition } from "react";
import { ExternalLink, Eye, EyeOff } from "lucide-react";
import { FriendBadge } from "@/components/FriendBadge";
import { FriendCard } from "@/components/FriendCard";
import { TranslationPanel } from "@/components/TranslationPanel";
import { isArchived, type AddressMap, type Contact } from "@/lib/contacts/contacts";
import { driveImageUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { PendingPuppy } from "@/components/PuppyLoader";
import { checkFacebookUrl, checkHttpsUrl, FACEBOOK_HOSTS, type LinkCheck } from "@/lib/links/validate";
import {
  friendAnchor,
  type FriendSubjectKind,
  FRIEND_OPT_INS,
  previewPublicFriend,
  type FriendOptIn,
  type ShelterFriend,
} from "@/lib/shelter-friends/friends";
import type { TranslationRow } from "@/lib/translations/types";
import { runUploadAction } from "@/lib/uploads/run-upload-action";
import {
  deleteFriend,
  removeFriendLogo,
  setFriendPublished,
  updateFriend,
  uploadFriendLogo,
  type FriendFields,
} from "@/app/management/shelter-friends/actions";
import type { ActionResult } from "@/lib/action-result";
import { OptionalDateInput } from "@/components/OptionalDateInput";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const inputClass =
  "w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary";
const buttonClass =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface-hover disabled:opacity-50 md:min-h-9";

/** Which contact detail each opt-in releases — the view's CASE columns (0076). */
/** What the card needs of the business it is about: a contact (a Partner) or a supplier (0336). */
export type FriendSubject = Pick<Contact, "id" | "name" | "phone" | "email" | "line_id" | "address" | "map_url" | "archived_at">;

const OPT_IN_SOURCE: Record<FriendOptIn, (c: FriendSubject) => string | null> = {
  show_phone: (c) => c.phone,
  show_email: (c) => c.email,
  show_line: (c) => c.line_id,
  show_address: (c) => c.address,
  show_map: (c) => c.map_url ?? c.address,
};

function fieldsFrom(friend: ShelterFriend): FriendFields {
  return {
    blurb: friend.blurb ?? "",
    helpKind: friend.help_kind ?? "",
    discountNote: friend.discount_note ?? "",
    websiteUrl: friend.website_url ?? "",
    facebookUrl: friend.facebook_url ?? "",
    friendSince: friend.friend_since ?? "",
    show_phone: friend.show_phone,
    show_email: friend.show_email,
    show_line: friend.show_line,
    show_address: friend.show_address,
    show_map: friend.show_map,
  };
}

/**
 * The Shelter Friend profile, on its own page under Management → Shelter Friends (the one place a Friend is edited or
 * removed; adding is the wizard). Write the profile, tick what the business agreed to show, publish it and see the card
 * exactly as /friends will draw it (the same FriendCard, fed by previewPublicFriend). The page asks friends.manage.
 */
export function ShelterFriendCard({
  contact,
  kind = "contact",
  friend,
  canManageTranslations = false,
  map,
  translations,
}: {
  contact: FriendSubject;
  /** Whose profile this is: a contact (default) or a supplier. */
  kind?: FriendSubjectKind;
  friend: ShelterFriend;
  /** friends.manage, what the translation panel's saves ask. */
  canManageTranslations?: boolean;
  /** The contact's address as a map (map-preview.ts), for the preview when Map is ticked. */
  map: AddressMap | null;
  translations: Partial<Record<"blurb" | "help_kind" | "discount_note", TranslationRow>>;
}) {
  const storage = usePhotoStorage();
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const move = useMoveAfterSave();
  const f = t.shelterFriends;
  const c = f.card;
  const [isPending, startTransition] = useTransition();
  // One per action: a request id kept from an unknown save must never reach another action.
  const setFriendPublishedCall = useWriteCall();
  const deleteFriendCall = useWriteCall();
  const updateFriendCall = useWriteCall();
  const removeFriendLogoCall = useWriteCall();
  const uploadFriendLogoCall = useWriteCall();
  // `at: "logo"` puts the message under the logo row. It used to show only
  // below Save, a screen away on a phone, so a failed upload (2026-09-25)
  // looked like nothing happened, or like the form had gone wrong.
  const [message, setMessage] = useState<{
    type: "error" | "success";
    text: string;
    at?: "logo";
  } | null>(null);
  const [editing, setEditing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [draft, setDraft] = useState<FriendFields | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);

  function run(action: () => Promise<ActionResult<{ success: string }>>, after?: () => void, at?: "logo") {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          setMessage({ type: "error", text: result.error, at });
        } else {
          setMessage({ type: "success", text: result.success, at });
          after?.();
        }
      } catch (err) {
        setMessage({
          type: "error",
          text: err instanceof Error ? err.message : t.common.failedToSave,
          at,
        });
      }
    });
  }

  const feedbackFor = (at?: "logo") =>
    message &&
    message.at === at && (
      <p role="status" className={`text-sm ${message.type === "error" ? "text-danger" : "text-success"}`}>
        {message.text}
      </p>
    );
  const feedback = feedbackFor();

  // The draft is seeded by Edit profile; until then it is the saved profile.
  const fields = draft ?? fieldsFrom(friend);

  const archived = isArchived(contact);
  const live = friend.published && !archived;
  // An archived contact's profile is off the site for a different reason,
  // which archivedHidden explains.
  const isDraft = !friend.published && !archived;
  const shown: FriendFields = editing ? fields : fieldsFrom(friend);
  const shownWebsite = checkHttpsUrl(shown.websiteUrl);
  const shownFacebook = checkFacebookUrl(shown.facebookUrl);
  const preview = previewPublicFriend(
    {
      id: friend.id,
      blurb: shown.blurb.trim() || null,
      help_kind: shown.helpKind.trim() || null,
      discount_note: shown.discountNote.trim() || null,
      // What the server would save: normalised, or left off while invalid.
      website_url: shownWebsite.ok ? shownWebsite.url : null,
      facebook_url: shownFacebook.ok ? shownFacebook.url : null,
      logo_drive_file_id: friend.logo_drive_file_id,
      friend_since: shown.friendSince || null,
      sort_order: friend.sort_order,
      show_phone: shown.show_phone,
      show_email: shown.show_email,
      show_line: shown.show_line,
      show_address: shown.show_address,
      show_map: shown.show_map,
    },
    contact,
  );

  const set = <K extends keyof FriendFields>(key: K, value: FriendFields[K]) =>
    setDraft({ ...fields, [key]: value });

  const websiteCheck = checkHttpsUrl(fields.websiteUrl);
  const facebookCheck = checkFacebookUrl(fields.facebookUrl);
  const linkError = (check: LinkCheck, hosts?: readonly string[]) =>
    check.ok
      ? null
      : check.error === "wrongHost"
        ? t.linkErrors.wrongHost((hosts ?? []).join(" / "))
        : t.linkErrors[check.error];
  const websiteError = linkError(websiteCheck);
  const facebookError = linkError(facebookCheck, FACEBOOK_HOSTS);

  const savedProse = [
    { key: "help_kind" as const, label: c.helpKind, value: friend.help_kind },
    { key: "blurb" as const, label: c.blurb, value: friend.blurb },
    { key: "discount_note" as const, label: c.discountNote, value: friend.discount_note },
  ];

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-foreground">{c.heading}</h2>
        <FriendBadge label={live ? c.onWebsite : isDraft ? c.draft : c.notOnWebsite} published={live} />
      </div>

      {/* Saving and publishing are separate steps, and an unpublished
          profile is indistinguishable from outside from a broken page
          (/friends just looks empty). So a draft says so for as long as
          it is one — including while it is being edited, just above Save. */}
      {isDraft && (
        <p className="rounded border border-dashed border-primary/40 bg-background px-3 py-2 text-sm text-foreground">
          {c.draftNotice}
        </p>
      )}

      {archived && friend.published && (
        <p className="rounded border border-dashed border-border bg-background px-3 py-2 text-sm text-muted">
          {c.archivedHidden}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {!editing && (
          <>
            <ActionButton
              icon={friend.published ? ACTION_ICONS.unpublish : ACTION_ICONS.publish}
              variant={friend.published ? "secondary" : "primary"}
              disabled={isPending}
              onClick={() => run(() => setFriendPublishedCall((requestId) => setFriendPublished(friend.id, !friend.published, requestId)))}
            >
              {friend.published ? c.unpublish : c.publish}
            </ActionButton>
            <ActionButton
              icon={ACTION_ICONS.edit}
              disabled={isPending}
              onClick={() => {
                setDraft(fieldsFrom(friend));
                setEditing(true);
              }}
            >
              {c.editProfile}
            </ActionButton>
          </>
        )}
        <button
          type="button"
          aria-expanded={showPreview}
          onClick={() => setShowPreview(!showPreview)}
          className={buttonClass}
        >
          {showPreview ? (
            <EyeOff aria-hidden="true" className="h-4 w-4" />
          ) : (
            <Eye aria-hidden="true" className="h-4 w-4" />
          )}
          {showPreview ? c.hidePreview : c.preview}
        </button>
        {live && (
          <Link
            href={`/friends#${friendAnchor(friend.id)}`}
            target="_blank"
            className={buttonClass}
          >
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            {c.viewOnSite}
          </Link>
        )}
        {/* Beside Unpublish rather than inside the edit form, so "hide for
            now" and "no longer a Friend" are read side by side. */}
        {!editing && (
          <span className="sm:ml-auto">
            <ActionButton
              icon={ACTION_ICONS.delete}
              variant="danger"
              disabled={isPending}
              onClick={async () => {
                if (await confirm({ body: c.removeConfirm(contact.name) })) {
                  // The profile this page is about is gone, so back to the list.
                  run(() => deleteFriendCall((requestId) => deleteFriend(friend.id, requestId)), () => move.push("/management/shelter-friends"));
                }
              }}
            >
              {c.removeProfile}
            </ActionButton>
          </span>
        )}
      </div>
      {!editing && <p className="text-xs text-muted">{c.actionsHint}</p>}
      {!editing && feedback}

      {showPreview && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4">
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-foreground">{c.previewHeading}</span>
            {editing && <span className="text-xs text-muted">{c.previewUnsaved}</span>}
            {!live && <span className="text-xs text-muted">{c.previewNotLive}</span>}
          </div>
          <div className="max-w-md">
            <FriendCard
              friend={preview}
              t={t}
              locale={locale}
              map={map}
            />
          </div>
        </div>
      )}

      {!editing && (
        <dl className="flex flex-col gap-3">
          {savedProse
            .filter((p) => p.value)
            .map((p) => (
              <div key={p.key} className="flex flex-col gap-1">
                <dt className="text-xs text-muted">{p.label}</dt>
                <dd className="whitespace-pre-line text-sm text-foreground">{p.value}</dd>
                {translations[p.key] && (
                  <TranslationPanel
                    key={translations[p.key]!.id + translations[p.key]!.updated_at}
                    row={translations[p.key]!}
                    canManage={canManageTranslations}
                    recordPath={`/management/shelter-friends/${friend.id}`}
                  />
                )}
              </div>
            ))}
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted">{c.optInsHeading}</dt>
            <dd className="text-sm text-foreground">
              {FRIEND_OPT_INS.filter((key) => friend[key])
                .map((key) => c.optIns[key])
                .join(" · ") || t.common.dash}
            </dd>
          </div>
        </dl>
      )}

      {editing && (
        // noValidate: the browser's own type="url" check would refuse a
        // bare "www.shop.co.th" that checkHttpsUrl accepts, so the shared
        // validator is the only rule (the inputs keep type="url" for the
        // phone keyboard).
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (websiteError || facebookError) return;
            // "Saved." after Save read as done; on a draft it wasn't.
            run(
              async () => {
                const result = await updateFriendCall((requestId) => updateFriend(friend.id, fields, requestId));
                return result.ok && !friend.published
                  ? { ok: true as const, success: c.savedDraft }
                  : result;
              },
              () => setEditing(false),
            );
          }}
        >
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-muted">{c.logo}</span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-border bg-white">
                {friend.logo_drive_file_id ? (
                  <Image
                    src={driveImageUrl(friend.logo_drive_file_id)}
                    alt={f.logoAlt(contact.name)}
                    fill
                    sizes="64px"
                    className="object-contain p-1"
                  />
                ) : (
                  <span className="text-xs text-muted">{c.noLogo}</span>
                )}
              </div>
              <ActionButton
                icon={ACTION_ICONS.uploadImage}
                disabled={!storage.usable || isPending}
                onClick={() => logoInput.current?.click()}
              >
                {isPending && <PendingPuppy />}
                {isPending ? t.common.uploading : friend.logo_drive_file_id ? c.replaceLogo : c.uploadLogo}
              </ActionButton>
              {friend.logo_drive_file_id && (
                <ActionButton
                  icon={ACTION_ICONS.removeImage}
                  variant="danger"
                  disabled={isPending}
                  onClick={async () => {
                    if (await confirm({ body: c.removeLogoConfirm })) {
                      run(() => removeFriendLogoCall((requestId) => removeFriendLogo(friend.id, requestId)), undefined, "logo");
                    }
                  }}
                >
                  {c.removeLogo}
                </ActionButton>
              )}
              <PhotoStorageNotice />
              <input disabled={!storage.usable}
                ref={logoInput}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const formData = new FormData();
                  run(
                    async () => {
                      const photo = await shrinkPhoto(file);
                      formData.append("file", photo);
                      return runUploadAction(photo, t.admin.website.errors, () =>
                        uploadFriendLogoCall((requestId) => uploadFriendLogo(friend.id, formData, requestId)),
                      );
                    },
                    undefined,
                    "logo",
                  );
                }}
              />
            </div>
            {feedbackFor("logo")}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">{c.helpKind}</span>
            <input
              value={fields.helpKind}
              onChange={(e) => set("helpKind", e.target.value)}
              placeholder={c.helpKindPlaceholder}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">{c.blurb}</span>
            <span className="text-xs text-muted">{c.blurbHint}</span>
            <textarea
              value={fields.blurb}
              onChange={(e) => set("blurb", e.target.value)}
              rows={3}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-muted">{c.discountNote}</span>
            <input
              value={fields.discountNote}
              onChange={(e) => set("discountNote", e.target.value)}
              placeholder={c.discountNotePlaceholder}
              className={inputClass}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted">{c.website}</span>
              <input
                type="url"
                inputMode="url"
                value={fields.websiteUrl}
                onChange={(e) => set("websiteUrl", e.target.value)}
                placeholder={c.websitePlaceholder}
                aria-invalid={websiteError ? true : undefined}
                className={inputClass}
              />
              {websiteError && <span className="text-xs text-danger">{websiteError}</span>}
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-muted">{c.facebook}</span>
              <input
                type="url"
                inputMode="url"
                value={fields.facebookUrl}
                onChange={(e) => set("facebookUrl", e.target.value)}
                placeholder={c.facebookPlaceholder}
                aria-invalid={facebookError ? true : undefined}
                className={inputClass}
              />
              {facebookError && <span className="text-xs text-danger">{facebookError}</span>}
            </label>
          </div>
          <label className="flex flex-col gap-1 sm:w-72">
            <span className="text-sm font-medium text-muted">{c.friendSince}</span>
            <OptionalDateInput
              label={c.friendSince}
              value={fields.friendSince}
              onValueChange={(v) => set("friendSince", v)}
              className={inputClass}
            />
          </label>

          <fieldset className="flex flex-col gap-2 rounded border border-border p-3">
            <legend className="px-1 text-sm font-medium text-foreground">{c.optInsHeading}</legend>
            <p className="text-xs text-muted">{c.optInsHint}</p>
            {FRIEND_OPT_INS.map((key) => {
              const value = OPT_IN_SOURCE[key](contact);
              return (
                <label key={key} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={fields[key]}
                    onChange={(e) => set(key, e.target.checked)}
                    className="mt-0.5 h-4 w-4"
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium text-foreground">{c.optIns[key]}</span>
                    <span className="truncate text-xs text-muted">{value?.trim() || c.notRecorded}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <div className="flex flex-wrap items-center gap-2">
            <ActionButton
              type="submit"
              icon={ACTION_ICONS.save}
              variant="primary"
              disabled={isPending || Boolean(websiteError || facebookError)}
            >
              {isPending ? t.common.saving : t.common.save}
            </ActionButton>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setDraft(fieldsFrom(friend));
                setEditing(false);
                setMessage(null);
              }}
              className={buttonClass}
            >
              {t.common.cancel}
            </button>
          </div>
          {feedback}
        </form>
      )}
    </section>
  );
}
