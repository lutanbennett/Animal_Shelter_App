import { labelIn, type Labels } from "@/lib/i18n/labels";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/i18n/locales";
import {
  checkFacebookUrl,
  checkInstagramUrl,
  checkMessengerUrl,
  checkWhatsAppNumber,
  checkXUrl,
} from "@/lib/links/validate";
import { dbErrorText } from "@/lib/db-error-text";

/**
 * The site_content singleton (0018, 0041, 0059): the public site's
 * settings â hero photo, tagline, contact details, visiting hours, the
 * featured resident. Long-form copy lives in site_pages (see pages.ts).
 */
export type SiteContent = {
  /** Every language beside English, per column (0506); the paired `_th` fields below are read from it. */
  labels?: Labels;
  hero_drive_file_id: string | null;
  /** This shelter's own logo (0429), set by set_shelter_logo(). Null = none uploaded; the public header then shows the name alone. */
  logo_drive_file_id: string | null;
  hero_alt: string;
  hero_alt_th: string | null;
  tagline: string;
  tagline_th: string | null;
  /** The hero's eyebrow, place line and headline (0481). Null/blank = today's dictionary string, per field and per language. */
  hero_eyebrow: string | null;
  hero_eyebrow_th: string | null;
  hero_place: string | null;
  hero_place_th: string | null;
  hero_heading: string | null;
  hero_heading_th: string | null;
  /** The footer's name line, the window/search title and the share description (0484). Null/blank = the dictionary string, per field and language. Each replaces the whole line. */
  footer_name: string | null;
  footer_name_th: string | null;
  /** The key of the colour theme the shelter chose for its public pages (0486); null = the standard palette. */
  colour_scheme: string | null;
  meta_title: string | null;
  meta_title_th: string | null;
  share_description: string | null;
  share_description_th: string | null;
  contact_email: string | null;
  contact_address: string | null;
  contact_phone: string | null;
  contact_line: string | null;
  contact_map_url: string | null;
  /** The shelter's own Facebook page and Instagram (0080). Not `contact_`-prefixed. */
  facebook_url: string | null;
  instagram_url: string | null;
  /** Messenger link, WhatsApp number (digits only, no "+") and X profile (0092). */
  messenger_url: string | null;
  whatsapp_number: string | null;
  x_url: string | null;
  visiting_hours: string | null;
  visiting_hours_th: string | null;
  featured_resident_id: string | null;
  /** Ordered contact channels, first = preferred (0111); see channels.ts. */
  preferred_channels: string[];
  /** A photo beside the heading of Donate, Foster and Volunteer (0200, 0201). */
  donate_photo_drive_file_id: string | null;
  donate_photo_alt: string | null;
  donate_photo_alt_th: string | null;
  foster_photo_drive_file_id: string | null;
  foster_photo_alt: string | null;
  foster_photo_alt_th: string | null;
  volunteer_photo_drive_file_id: string | null;
  volunteer_photo_alt: string | null;
  volunteer_photo_alt_th: string | null;
  about_photo_drive_file_id: string | null;
  about_photo_alt: string | null;
  about_photo_alt_th: string | null;
  /** The trust block (0237): registration line, Thai address, and the Donate split. */
  registration_text: string | null;
  registration_text_th: string | null;
  contact_address_th: string | null;
  gift_split_year: number | null;
  gift_split_unit: "percent" | "baht" | null;
  gift_split_food: number | string | null;
  gift_split_vet: number | string | null;
  gift_split_sterilisation: number | string | null;
  gift_split_running: number | string | null;
  /** Pages and sections switched off on the public site (0256): `page:<key>`, `section:<group>`. */
  hidden_public_pages: string[];
};

/** The paired Thai fields of SiteContent. The columns are gone from the read: they are filled from `labels` (0512: the view's own English names are the keys). */
const THAI_FIELDS = ["hero_alt","tagline","visiting_hours","donate_photo_alt","foster_photo_alt","volunteer_photo_alt","about_photo_alt","registration_text","contact_address","hero_eyebrow","hero_place","hero_heading","footer_name","meta_title","share_description"] as const;

export const SITE_CONTENT_COLUMNS =
  "hero_drive_file_id, logo_drive_file_id, hero_alt, tagline, contact_email, contact_address, contact_phone, contact_line, contact_map_url, facebook_url, instagram_url, messenger_url, whatsapp_number, x_url, visiting_hours, featured_resident_id, preferred_channels, donate_photo_drive_file_id, donate_photo_alt, foster_photo_drive_file_id, foster_photo_alt, volunteer_photo_drive_file_id, volunteer_photo_alt, about_photo_drive_file_id, about_photo_alt, registration_text, gift_split_year, gift_split_unit, gift_split_food, gift_split_vet, gift_split_sterilisation, gift_split_running, hidden_public_pages, hero_eyebrow, hero_place, hero_heading, footer_name, meta_title, share_description, colour_scheme, labels";

/** A row of public_site_content with its Thai fields read from `labels`. */
export function withThaiFields<T extends Record<string, unknown> & { labels?: Labels }>(row: T): T {
  const out: Record<string, unknown> = { ...row };
  for (const key of THAI_FIELDS) {
    const text = labelIn(row.labels, key, "th"); if (text !== null) out[`${key}_th`] = text;
  }
  return out as T;
}

/**
 * The read with its outcome kept: the content, nothing (the row is missing), or what failed.
 * Only the Website admin screen needs the three apart; every public page goes through
 * loadSiteContent below and keeps degrading quietly.
 */
export type SiteContentRead =
  | { state: "ok"; content: SiteContent }
  | { state: "missing" }
  | { state: "failed"; message: string };

export async function readSiteContent(supabase: SupabaseClient): Promise<SiteContentRead> {
  const { data, error } = await supabase
    .from("public_site_content")
    .select(SITE_CONTENT_COLUMNS)
    .eq("id", true)
    .limit(1)
    .returns<SiteContent[]>();
  if (error) return { state: "failed", message: await dbErrorText("site.content", error) };
  const row = data?.[0];
  return row ? { state: "ok", content: withThaiFields(row) } : { state: "missing" };
}

export async function loadSiteContent(
  supabase: SupabaseClient,
): Promise<SiteContent | null> {
  const read = await readSiteContent(supabase);
  return read.state === "ok" ? read.content : null;
}

/**
 * A paired-column label (`tagline` / `tagline_th`) in the reader's
 * language â the `name_th` rule: the Thai when set and wanted, else the
 * English. Empty strings count as unset.
 */
export function pairedText(
  locale: Locale,
  en: string | null | undefined,
  th: string | null | undefined,
): string {
  if (locale === "th" && th?.trim()) return th.trim();
  return en?.trim() ?? "";
}

/**
 * A LINE contact as a link. Admins type either an id ("@lannacare") or a
 * full add-friend URL; an id becomes the line.me "add friend" link, and
 * the label is always what they typed.
 */
export function lineLink(contactLine: string | null | undefined): {
  href: string;
  label: string;
} | null {
  const value = contactLine?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return { href: value, label: value };
  // LINE has two add-friend forms: "@id" for an Official Account, "~id" for
  // a personal id. The @ the admin typed says which one they have.
  const prefix = value.startsWith("@") ? "" : "~";
  return { href: `https://line.me/R/ti/p/${prefix}${encodeURIComponent(value)}`, label: value };
}

/**
 * lineLink, but opening a chat with `text` already typed — when LINE can
 * do that. Only a LINE Official Account (an id typed with its "@") takes a
 * prefilled message, through the oaMessage link; a personal id or a pasted
 * URL has no such link, so it gets the plain one and the visitor types.
 */
export function lineMessageLink(
  contactLine: string | null | undefined,
  text: string,
): { href: string; label: string } | null {
  const plain = lineLink(contactLine);
  const value = contactLine?.trim();
  if (!plain || !value?.startsWith("@")) return plain;
  return {
    href: `https://line.me/R/oaMessage/${encodeURIComponent(value)}/?${encodeURIComponent(text)}`,
    label: value,
  };
}

/**
 * The shelter's social links as the public pages show them: each only
 * when set *and* passing the same check the Website form applies. The
 * form already refuses anything else, but the database check is looser
 * (any http(s) link), so a value that got in some other way is left
 * out rather than linked.
 */
export function socialLinks(
  content: Pick<
    SiteContent,
    "facebook_url" | "instagram_url" | "messenger_url" | "whatsapp_number" | "x_url"
  > | null,
): {
  facebook: string | null;
  instagram: string | null;
  x: string | null;
  messenger: string | null;
  /** The wa.me chat link built from the stored digits. */
  whatsapp: string | null;
} {
  const facebook = checkFacebookUrl(content?.facebook_url);
  const instagram = checkInstagramUrl(content?.instagram_url);
  const x = checkXUrl(content?.x_url);
  const messenger = checkMessengerUrl(content?.messenger_url);
  const whatsapp = checkWhatsAppNumber(content?.whatsapp_number);
  return {
    facebook: facebook.ok ? facebook.url : null,
    instagram: instagram.ok ? instagram.url : null,
    x: x.ok ? x.url : null,
    messenger: messenger.ok ? messenger.url : null,
    whatsapp: whatsapp.ok && whatsapp.number ? `https://wa.me/${whatsapp.number}` : null,
  };
}

/** The four-line "Where your gift goes" block, or null unless all four shares and a year are set. */
export function giftSplit(content: SiteContent | null) {
  if (!content?.gift_split_year || !content.gift_split_unit) return null;
  const raw = [content.gift_split_food, content.gift_split_vet, content.gift_split_sterilisation, content.gift_split_running];
  if (raw.some((v) => v == null)) return null;
  const [food, vet, sterilisation, running] = raw.map(Number);
  return { year: content.gift_split_year, unit: content.gift_split_unit, food, vet, sterilisation, running };
}

/** Visiting hours as lines, one per day or range. */
export function visitingHoursLines(
  locale: Locale,
  content: Pick<SiteContent, "visiting_hours" | "visiting_hours_th"> | null,
): string[] {
  return pairedText(locale, content?.visiting_hours, content?.visiting_hours_th)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * The typical-clinic-visit estimate (0071): the flat figure the cashflow
 * forecast uses for a visit that is booked but not yet invoiced.
 *
 * Deliberately not part of SITE_CONTENT_COLUMNS, and so not in SiteContent.
 * It lives on site_content because that is the app's only singleton
 * settings row, but every public page loads SITE_CONTENT_COLUMNS and there
 * is no reason to ship an internal cost figure in the landing page's
 * payload. Only /admin/website and the forecast read it, through here.
 *
 * That is hygiene, not a security boundary, and must not be mistaken for
 * one: site_content is public-read (0018, `using (true)`) and the anon key
 * ships in the client bundle by design, so anyone can read every column of
 * this row straight from PostgREST whatever the app selects. What keeps
 * site_content safe is that nothing on it is sensitive. A figure that is —
 * salaries, rent — needs its own table with its own policy (0039 is the
 * pattern), not another column here.
 */
export async function loadClinicVisitEstimate(
  supabase: SupabaseClient,
): Promise<number | null> {
  const { data } = await supabase
    .from("site_content")
    .select("clinic_visit_estimate")
    .eq("id", true)
    .limit(1)
    .returns<{ clinic_visit_estimate: number | string | null }[]>();
  // numeric(12, 2) can come back as a string from PostgREST.
  const raw = data?.[0]?.clinic_visit_estimate;
  return raw == null ? null : Number(raw);
}
