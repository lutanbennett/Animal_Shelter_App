"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useWriteForm } from "@/lib/use-write-form";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { SiteContent } from "@/lib/site/content";
import { SITE_THEMES, SITE_THEME_PREVIEW, SITE_THEME_STANDARD_PREVIEW, parseSiteTheme } from "@/lib/site/theme";
import {
  checkFacebookUrl,
  checkInstagramUrl,
  checkMessengerUrl,
  checkWhatsAppNumber,
  checkXUrl,
  FACEBOOK_HOSTS,
  INSTAGRAM_HOSTS,
  linkErrorText,
  MESSENGER_HOSTS,
  X_HOSTS,
} from "@/lib/links/validate";
import { ContactChannelPicker } from "./ContactChannelPicker";
import { proposeSiteContent, updateSiteContent } from "./actions";

const inputClass =
  "rounded border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

/**
 * The short labels and contact details on site_content: each label has
 * its English and Thai side by side (paired columns, 0059), the contact
 * ways are language-neutral. The long-form pages are SitePageForm.
 */
export function SiteSettingsForm({
  content,
  canEdit = false,
  canPropose = false,
}: {
  content: SiteContent;
  /** website.content, the activity updateSiteContent asks. Defaults to false so a caller that forgets offers no Save. */
  canEdit?: boolean;
  /** website.propose, the activity proposeSiteContent asks: the settings are saved as a draft that waits for approval. Defaults to false. */
  canPropose?: boolean;
}) {
  const [state, onSubmit, pending] = useWriteForm(canEdit ? updateSiteContent : proposeSiteContent, undefined);
  const { t } = useI18n();
  const s = t.admin.website.settings;

  // The social links are checked as they are typed, with the same rule
  // the action applies, and kept in state so a refused save doesn't
  // clear what was pasted (React resets a form's uncontrolled fields).
  const [facebookUrl, setFacebookUrl] = useState(content.facebook_url ?? "");
  const [instagramUrl, setInstagramUrl] = useState(content.instagram_url ?? "");
  const facebookError = linkErrorText(t.linkErrors, checkFacebookUrl(facebookUrl), FACEBOOK_HOSTS);
  const instagramError = linkErrorText(
    t.linkErrors,
    checkInstagramUrl(instagramUrl),
    INSTAGRAM_HOSTS,
  );
  const [xUrl, setXUrl] = useState(content.x_url ?? "");
  const xError = linkErrorText(t.linkErrors, checkXUrl(xUrl), X_HOSTS);
  const [messengerUrl, setMessengerUrl] = useState(content.messenger_url ?? "");
  const messengerError = linkErrorText(
    t.linkErrors,
    checkMessengerUrl(messengerUrl),
    MESSENGER_HOSTS,
  );
  // Stored as digits only (0092); shown back with its "+" so it reads as
  // the number the admin typed. The action strips it again on save.
  const [whatsapp, setWhatsapp] = useState(
    content.whatsapp_number ? `+${content.whatsapp_number}` : "",
  );
  const whatsappError = checkWhatsAppNumber(whatsapp).ok ? null : t.linkErrors.whatsappNumber;
  // The picker below lists only the ways to get in touch that have a value.
  const [contactEmail, setContactEmail] = useState(content.contact_email ?? "");
  const [contactPhone, setContactPhone] = useState(content.contact_phone ?? "");
  const [contactLine, setContactLine] = useState(content.contact_line ?? "");
  const anyError = Boolean(
    facebookError || instagramError || xError || messengerError || whatsappError,
  );

  function socialLink(
    name: "facebook_url" | "instagram_url" | "x_url" | "messenger_url",
    label: string,
    hint: string,
    value: string,
    setValue: (value: string) => void,
    error: string | null,
    placeholder: string,
  ) {
    const hintId = `${name}-hint`;
    return (
      <label className="flex flex-col gap-1 text-sm font-medium text-muted">
        {label}
        {/* Not type="url": the browser's own check would refuse a bare
            "facebook.com/…" that the validator accepts, and speak over
            its messages with one of its own. */}
        <input
          name={name}
          inputMode="url"
          autoComplete="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={hintId}
          className={inputClass}
        />
        {error ? (
          <span id={hintId} className="text-xs font-normal text-danger">
            {error}
          </span>
        ) : (
          <span id={hintId} className="text-xs font-normal">
            {hint}
          </span>
        )}
      </label>
    );
  }

  function pair(
    name: keyof SiteContent & string,
    label: string,
    hint?: string,
    rows?: number,
  ) {
    const thName = `${name}_th` as keyof SiteContent & string;
    const Field = rows ? "textarea" : "input";
    return (
      <div className="flex flex-col gap-2">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-muted">{label}</span>
          {hint && <span className="text-xs text-muted">{hint}</span>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t.translations.language.en}
            <Field
              name={name}
              defaultValue={(content[name] as string | null) ?? ""}
              rows={rows}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {t.translations.language.th}
            <Field
              name={thName}
              lang="th"
              defaultValue={(content[thName] as string | null) ?? ""}
              rows={rows}
              className={inputClass}
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-5 rounded border border-border bg-surface p-4"
    >
      <div>
        <h2 className="text-lg font-semibold text-foreground">{s.heading}</h2>
        <p className="text-sm text-muted">{s.subtitle}</p>
      </div>

      {/* Drawn only where the Save is: the colours are saved by the same action, which asks the same card. */}
      {(canEdit || canPropose) && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-muted">{s.siteTheme}</legend>
          <p className="text-xs text-muted">{s.siteThemeHint}</p>
          <div className="flex flex-wrap gap-3">
            {([null, ...SITE_THEMES] as const).map((key) => {
              const swatches = key ? SITE_THEME_PREVIEW[key] : SITE_THEME_STANDARD_PREVIEW;
              const label = key ? s.siteThemeNames[key] : s.siteThemeStandard;
              return (
                <label key={key ?? "standard"} className="flex cursor-pointer flex-col gap-1 rounded border border-border p-2 text-sm text-foreground has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary">
                  <input type="radio" name="colour_scheme" value={key ?? ""} defaultChecked={parseSiteTheme(content.colour_scheme) === key} className="sr-only" />
                  <span className="flex h-8 w-28 overflow-hidden rounded border border-border" aria-hidden>
                    {swatches.map((c, i) => (
                      <span key={i} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                  {label}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {pair("hero_eyebrow", s.heroEyebrow, s.heroEyebrowHint)}
      {pair("hero_place", s.heroPlace, s.heroPlaceHint)}
      {pair("hero_heading", s.heroHeading, s.heroHeadingHint)}
      {pair("tagline", s.tagline, s.taglineHint)}
      {pair("footer_name", s.footerName, s.footerNameHint)}
      {pair("meta_title", s.metaTitle, s.metaTitleHint)}
      {pair("share_description", s.shareDescription, s.shareDescriptionHint, 2)}
      {pair("hero_alt", s.heroAlt, s.heroAltHint)}
      {pair("visiting_hours", s.visitingHours, s.visitingHoursHint, 3)}
      {pair("registration_text", s.registration, s.registrationHint)}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.contactEmail}
          <input
            name="contact_email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.contactPhone}
          <input
            name="contact_phone"
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.contactLine}
          <input
            name="contact_line"
            value={contactLine}
            onChange={(e) => setContactLine(e.target.value)}
            placeholder="@lannacare"
            className={inputClass}
          />
          <span className="text-xs font-normal">{s.contactLineHint}</span>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.contactAddress}
          <input
            name="contact_address"
            defaultValue={content.contact_address ?? ""}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.contactAddressTh}
          <input
            name="contact_address_th"
            lang="th"
            defaultValue={content.contact_address_th ?? ""}
            className={inputClass}
          />
          <span className="text-xs font-normal">{s.contactAddressThHint}</span>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-muted sm:col-span-2">
          {s.contactMapUrl}
          <input
            name="contact_map_url"
            type="url"
            defaultValue={content.contact_map_url ?? ""}
            placeholder="https://maps.app.goo.gl/…"
            className={inputClass}
          />
          <span className="text-xs font-normal">{s.contactMapUrlHint}</span>
        </label>
        {socialLink(
          "facebook_url",
          s.facebookUrl,
          s.facebookUrlHint,
          facebookUrl,
          setFacebookUrl,
          facebookError,
          "https://www.facebook.com/…",
        )}
        {socialLink(
          "instagram_url",
          s.instagramUrl,
          s.instagramUrlHint,
          instagramUrl,
          setInstagramUrl,
          instagramError,
          "https://www.instagram.com/…",
        )}
        {socialLink(
          "x_url",
          s.xUrl,
          s.xUrlHint,
          xUrl,
          setXUrl,
          xError,
          "https://x.com/…",
        )}
        {socialLink(
          "messenger_url",
          s.messengerUrl,
          s.messengerUrlHint,
          messengerUrl,
          setMessengerUrl,
          messengerError,
          "https://m.me/…",
        )}
        <label className="flex flex-col gap-1 text-sm font-medium text-muted">
          {s.whatsappNumber}
          <input
            name="whatsapp_number"
            type="tel"
            autoComplete="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="+66 81 234 5678"
            aria-invalid={whatsappError ? true : undefined}
            aria-describedby="whatsapp_number-hint"
            className={inputClass}
          />
          <span
            id="whatsapp_number-hint"
            className={`text-xs font-normal ${whatsappError ? "text-danger" : ""}`}
          >
            {whatsappError ?? s.whatsappNumberHint}
          </span>
        </label>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-medium text-muted">{s.giftSplitHeading}</legend>
        <p className="text-xs text-muted">{s.giftSplitHint}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs text-muted">
            {s.giftSplitYear}
            <input name="gift_split_year" inputMode="numeric" defaultValue={content.gift_split_year ?? ""} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            {s.giftSplitUnit}
            <select name="gift_split_unit" defaultValue={content.gift_split_unit ?? ""} className={inputClass}>
              <option value=""></option>
              <option value="percent">{s.giftSplitPercent}</option>
              <option value="baht">{s.giftSplitBaht}</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([
            ["gift_split_food", s.giftSplitFood, content.gift_split_food],
            ["gift_split_vet", s.giftSplitVet, content.gift_split_vet],
            ["gift_split_sterilisation", s.giftSplitSterilisation, content.gift_split_sterilisation],
            ["gift_split_running", s.giftSplitRunning, content.gift_split_running],
          ] as const).map(([name, label, value]) => (
            <label key={name} className="flex flex-col gap-1 text-xs text-muted">
              {label}
              <input name={name} inputMode="decimal" defaultValue={value == null ? "" : Number(value)} className={inputClass} />
            </label>
          ))}
        </div>
      </fieldset>

      <ContactChannelPicker
        stored={content.preferred_channels}
        available={{
          line: Boolean(contactLine.trim()),
          messenger: Boolean(messengerUrl.trim()) && !messengerError,
          whatsapp: !whatsappError && Boolean(whatsapp.trim()),
          instagram: Boolean(instagramUrl.trim()) && !instagramError,
          phone: Boolean(contactPhone.trim()),
          email: Boolean(contactEmail.trim()),
        }}
      />

      <div className="flex items-center gap-3">
        {(canEdit || canPropose) && (
          <ActionButton type="submit" icon={ACTION_ICONS.save} variant="primary" disabled={pending || anyError}>
            {pending ? t.common.saving : canEdit ? t.common.saveChanges : t.admin.website.pages.proposeChanges}
          </ActionButton>
        )}
        {state && !state.ok && (
          <p className="text-sm text-danger">{state.error}</p>
        )}
        {state && state.ok && (
          <p className="text-sm text-success">{state.success}</p>
        )}
      </div>
    </form>
  );
}
