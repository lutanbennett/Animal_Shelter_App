"use client";

import { ContactActions } from "@/components/ContactActions";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { Fragment, useState, useTransition } from "react";
import Link from "@/components/Link";
import { deleteContact, updateContact } from "./actions";
import { ArchiveContactControl } from "@/components/ArchiveContactControl";
import { ACTION_ICONS } from "@/components/hub-icons";
import { RowActionButton } from "@/components/RowAction";
import { ArchivedBadge } from "@/components/ArchivedBadge";
import { FriendBadge } from "@/components/FriendBadge";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { contactTypeLabel } from "@/lib/i18n/enum-labels";
import {
  addressText,
  CARER_CONTACT_TYPE,
  PEOPLE_CONTACT_TYPES,
  contactAddressFields,
  isArchived,
  type Contact,
  type ContactType,
} from "@/lib/contacts/contacts";

export type ContactRow = Contact & {
  /** placement_history rows as carer, any status — locks type and delete. */
  placement_count: number;
  /** Of those, still open: residents living with this carer now. */
  in_care_count: number;
  /** The residents behind in_care_count — blocks archiving, with a return link each. */
  residents_in_care: { id: string; name: string }[];
  /** Shelter Friend profile (0076): null when there is none, else whether it is published. */
  friend_published: boolean | null;
};

/**
 * The two boxes as they open for editing. A row from before 0164, with its
 * link still at the front of the address, opens already split — the link in
 * Map link, the words in Address — so saving it once moves the link.
 */
function placeFields(contact: Contact) {
  const split = contactAddressFields(contact.address, contact.map_url);
  return split.ok
    ? { address: split.address ?? "", mapUrl: split.map_url ?? "" }
    : { address: contact.address ?? "", mapUrl: contact.map_url ?? "" };
}

const inputClass =
  "w-full rounded border border-border bg-background px-2 py-1 text-sm text-foreground outline-none focus:border-primary";

function ContactRowItem({ contact, canBrowse = false }: { contact: ContactRow; canBrowse?: boolean }) {
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const c = t.management.contacts;
  const a = t.contacts.archive;
  const archived = isArchived(contact);
  const [name, setName] = useState(contact.name);
  // One per action: a request id kept from an unknown save must never reach another action.
  const deleteContactCall = useWriteCall();
  const updateContactCall = useWriteCall();
  const [type, setType] = useState<ContactType>(contact.type);
  const [phone, setPhone] = useState(contact.phone ?? "");
  const [email, setEmail] = useState(contact.email ?? "");
  const [lineId, setLineId] = useState(contact.line_id ?? "");
  const [messengerId, setMessengerId] = useState(contact.messenger_id ?? "");
  const [whatsapp, setWhatsapp] = useState(contact.whatsapp ?? "");
  const [address, setAddress] = useState(() => placeFields(contact).address);
  const [mapUrl, setMapUrl] = useState(() => placeFields(contact).mapUrl);
  const [notes, setNotes] = useState(contact.notes ?? "");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<
    { type: "error" | "success"; text: string } | null
  >(null);
  const [isPending, startTransition] = useTransition();

  // Mirrors the server-side rules so the controls explain themselves
  // instead of failing on save.
  const typeLocked = contact.placement_count > 0;
  const deleteBlocker =
    contact.placement_count > 0 ? c.errors.hasPlacements(contact.placement_count) : null;

  function reset() {
    setName(contact.name);
    setType(contact.type);
    setPhone(contact.phone ?? "");
    setEmail(contact.email ?? "");
    setLineId(contact.line_id ?? "");
    setMessengerId(contact.messenger_id ?? "");
    setWhatsapp(contact.whatsapp ?? "");
    const place = placeFields(contact);
    setAddress(place.address);
    setMapUrl(place.mapUrl);
    setNotes(contact.notes ?? "");
  }

  function handleSave() {
    setMessage(null);
    startTransition(async () => {
      const result = await updateContactCall((requestId) => updateContact(contact.id, {
        name,
        type,
        phone,
        email,
        lineId,
        messengerId,
        whatsapp,
        address,
        mapUrl,
        notes,
      }, requestId));
      if (!result.ok) {
        setMessage({ type: "error", text: result.error });
        return;
      }
      setEditing(false);
      setMessage({ type: "success", text: t.common.saved });
    });
  }

  async function handleDelete() {
    if (!await confirm({ body: c.deleteConfirm(contact.name), confirmLabel: t.common.delete })) return;
    setMessage(null);
    startTransition(async () => {
      const result = await deleteContactCall((requestId) => deleteContact(contact.id, requestId));
      if (!result.ok) setMessage({ type: "error", text: result.error });
    });
  }

  return (
    <Fragment>
      <tr
        className={`align-top hover:bg-surface-hover ${archived && !editing ? "bg-surface/60" : ""}`}
      >
        <td className="px-4 py-2">
          {editing ? (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${inputClass} min-w-36`}
            />
          ) : (
            <div className="flex flex-col gap-1">
              {canBrowse ? (
                <Link
                  href={`/contacts/${contact.id}`}
                  className={`font-medium hover:underline ${archived ? "text-muted" : "text-foreground"}`}
                >
                  {contact.name}
                </Link>
              ) : (
                <span className={`font-medium ${archived ? "text-muted" : "text-foreground"}`}>{contact.name}</span>
              )}
              {contact.friend_published !== null && (
                <FriendBadge
                  label={t.shelterFriends.badge}
                  published={contact.friend_published && !archived}
                  title={
                    contact.friend_published && !archived
                      ? t.shelterFriends.card.onWebsite
                      : archived
                        ? t.shelterFriends.card.notOnWebsite
                        : t.shelterFriends.card.draft
                  }
                />
              )}
              {archived && (
                <>
                  <ArchivedBadge label={a.badge} />
                  <span className="text-xs text-muted">
                    {a.archivedOn(formatDate(contact.archived_at, locale))}
                  </span>
                  {contact.archive_reason && (
                    <span className="max-w-48 whitespace-pre-line text-xs text-muted">
                      {a.reason(contact.archive_reason)}
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <select
              value={type}
              disabled={typeLocked}
              title={
                typeLocked
                  ? c.errors.typeLockedByPlacements(contact.placement_count)
                  : undefined
              }
              onChange={(e) => setType(e.target.value as ContactType)}
              className={`${inputClass} min-w-28 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {PEOPLE_CONTACT_TYPES.map((option) => (
                <option key={option} value={option}>
                  {contactTypeLabel(t, option)}
                </option>
              ))}
            </select>
          ) : (
            <span
              className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
                contact.type === CARER_CONTACT_TYPE
                  ? "bg-success/15 text-success"
                  : "bg-surface-hover text-muted"
              }`}
            >
              {contactTypeLabel(t, contact.type)}
            </span>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex min-w-40 flex-col gap-1">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={c.createForm.phonePlaceholder}
                aria-label={c.createForm.phone}
                className={inputClass}
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={c.createForm.emailPlaceholder}
                aria-label={c.createForm.email}
                className={inputClass}
              />
              <input
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder={c.createForm.lineId}
                aria-label={c.createForm.lineId}
                className={inputClass}
              />
              <input
                value={messengerId}
                onChange={(e) => setMessengerId(e.target.value)}
                placeholder={c.createForm.messenger}
                aria-label={c.createForm.messenger}
                className={inputClass}
              />
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder={c.createForm.whatsapp}
                aria-label={c.createForm.whatsapp}
                className={inputClass}
              />
            </div>
          ) : (
            // One icon per method the record has; the values are in each
            // icon's label and tooltip, and written out on the contact's page.
            <ContactActions contact={contact} showMap={false} align="start" />
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <div className="flex flex-col gap-1">
              <textarea
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-label={c.createForm.address}
                placeholder={c.createForm.addressPlaceholder}
                rows={2}
                className={`${inputClass} min-w-48`}
              />
              <span className="max-w-xs text-xs text-muted">{c.createForm.addressHint}</span>
              <label className="mt-1 text-xs font-medium text-muted" htmlFor={`map-url-${contact.id}`}>
                {c.createForm.mapUrl}
              </label>
              <input
                id={`map-url-${contact.id}`}
                inputMode="url"
                value={mapUrl}
                onChange={(e) => setMapUrl(e.target.value)}
                placeholder={c.createForm.mapUrlPlaceholder}
                className={`${inputClass} min-w-48`}
              />
              <span className="max-w-xs text-xs text-muted">{c.createForm.mapUrlHint}</span>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              <span className="line-clamp-2 max-w-xs whitespace-pre-line text-muted">
                {addressText(contact.address) || t.common.dash}
              </span>
              {contact.map_url && (
                <a
                  href={contact.map_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary underline-offset-2 hover:underline"
                >
                  {c.createForm.mapUrl} ↗
                </a>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-2">
          {editing ? (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={c.createForm.notesPlaceholder}
              rows={2}
              className={`${inputClass} min-w-48`}
            />
          ) : (
            <span className="line-clamp-2 max-w-xs whitespace-pre-line text-muted">
              {contact.notes ?? t.common.dash}
            </span>
          )}
        </td>
        <td className="px-4 py-2 text-muted">
          {contact.type === CARER_CONTACT_TYPE || contact.placement_count > 0 ? (
            canBrowse ? (
              <Link
                href={`/contacts/${contact.id}`}
                className="flex flex-col whitespace-nowrap hover:underline"
              >
                <span className={contact.in_care_count > 0 ? "text-success" : undefined}>
                  {c.table.inCare(contact.in_care_count)}
                </span>
                <span className="text-xs">
                  {c.table.placementCount(contact.placement_count)}
                </span>
              </Link>
            ) : (
              <div className="flex flex-col whitespace-nowrap">
                <span className={contact.in_care_count > 0 ? "text-success" : undefined}>
                  {c.table.inCare(contact.in_care_count)}
                </span>
                <span className="text-xs">
                  {c.table.placementCount(contact.placement_count)}
                </span>
              </div>
            )
          ) : (
            t.common.dash
          )}
        </td>
        <td className="px-4 py-2">
          <div className="flex flex-wrap items-start gap-2">
            {editing ? (
              <>
                <ActionButton icon={ACTION_ICONS.save} variant="primary" compact disabled={isPending} onClick={handleSave}>
                  {t.common.save}
                </ActionButton>
                <ActionButton
                  icon={ACTION_ICONS.clear}
                  compact
                  disabled={isPending}
                  onClick={() => {
                    setEditing(false);
                    reset();
                  }}
                >
                  {t.common.cancel}
                </ActionButton>
              </>
            ) : (
              <RowActionButton
                onClick={() => setEditing(true)}
                label={t.common.edit}
                subject={contact.name}
                icon={ACTION_ICONS.edit}
              />
            )}
            <RowActionButton
              disabled={isPending || deleteBlocker !== null}
              onClick={handleDelete}
              label={t.common.delete}
              hint={deleteBlocker ?? undefined}
              subject={contact.name}
              icon={ACTION_ICONS.delete}
              tone="danger"
            />
            {!editing && (
              <ArchiveContactControl
                iconOnly
                contact={contact}
                residentsInCare={contact.residents_in_care}
              />
            )}
          </div>
        </td>
      </tr>
      {message && (
        <tr>
          <td
            colSpan={7}
            className={`px-4 pb-2 text-xs ${
              message.type === "error" ? "text-danger" : "text-success"
            }`}
          >
            {message.text}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function ContactsTable({ contacts, canBrowse = false }: { contacts: ContactRow[]; /** contacts.browse edit: the /contacts/[id] links. Defaults to false. */ canBrowse?: boolean }) {
  const { t } = useI18n();
  const h = t.management.contacts.table;

  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">{h.name}</th>
            <th className="px-4 py-2 font-medium">{h.type}</th>
            <th className="px-4 py-2 font-medium">{h.contactDetails}</th>
            <th className="px-4 py-2 font-medium">{h.address}</th>
            <th className="px-4 py-2 font-medium">{h.notes}</th>
            <th className="px-4 py-2 font-medium">{h.residents}</th>
            <th className="px-4 py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {contacts.map((contact) => (
            <ContactRowItem key={contact.id} contact={contact} canBrowse={canBrowse} />
          ))}
          {contacts.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-6 text-center text-muted">
                {h.noContacts}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
