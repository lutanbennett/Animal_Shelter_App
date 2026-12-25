"use server";

import { defaultLocale, locales } from "@/lib/i18n/locales";
import { driveRootFolderId } from "@/lib/shelter-settings";
import { forgetLoginLogo } from "@/lib/login-identity";
import { revalidatePath } from "next/cache";
import {
  runWriteAction,
  type ActionRefusal,
  type ActionResult,
  type WriteMessages,
} from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { mapLinkLeadsSomewhere } from "@/lib/contacts/map-preview";
import { createClient } from "@/lib/supabase/server";
import { MAX_LOGO_BYTES, MAX_UPLOAD_BYTES, WEBSITE_IMAGE_MIME_TYPES } from "@/lib/uploads/limits";
import { checkFileSignature, formatNames } from "@/lib/uploads/file-signature";
import { getT } from "@/lib/i18n/get-t";
import { dbRefusal } from "@/lib/db-refusal";
import { labelValuesFromForm, withLabel, withLabelValues, type LabelValues, type Labels, readCurrentLabels } from "@/lib/i18n/labels";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { isContactChannel } from "@/lib/site/channels";
import { PAGE_PHOTO_SLUGS, isSitePageSlug, type SitePageSlug } from "@/lib/site/pages";
import { parseBahtAmount, todayIso } from "@/lib/format";
import {
  checkFacebookUrl,
  checkHttpsUrl,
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
import {
  confirmUploaded,
  findOrCreateFolder,
  getDriveClient,
  uploadImageToFolder,
} from "@/lib/google/drive";
import {
  checkDonationUrl,
  DONATION_DOMAINS,
  isDonationWay,
  type DonationWay,
} from "@/lib/links/donation";
import { driveErrorMessage } from "@/lib/google/drive-errors";
import { can } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { hideableEntries } from "@/lib/public-pages";
import { parseSiteTheme } from "@/lib/site/theme";
import { WEBSITE_FOLDER } from "@/lib/google/drive-folders";

export type SiteContentFormState = ActionResult<{ success: string }> | undefined;

const refuse = (error: string): ActionRefusal => ({ ok: false, error });

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction()
// (docs/decisions/2026-11-01-write-paths-tail-b.md). Three shapes, by how the browser calls it:
//   - a form (useWriteForm) or an upload of a FormData: the id travels IN the FormData, signature unchanged;
//   - a direct call with arguments: the request id is the LAST argument.
const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

/** Every public page reads site_content (the footer), so all of them. */
function revalidateWebsitePages() {
  revalidatePath("/admin/website");
  // Each page's wording and its photo are edited on a page of its own, which shows both.
  revalidatePath("/admin/website/pages/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/adopt");
  revalidatePath("/adopt/[id]", "page");
  revalidatePath("/our-work");
  revalidatePath("/foster");
  revalidatePath("/volunteer");
  revalidatePath("/donate");
  revalidatePath("/adopt/international");
  revalidatePath("/friends/join");
}

/**
 * Switch a public page, or a whole menu section, off or on (0256's hidden_public_pages; the
 * entries are `page:<key>` and `section:<group>`). One entry at a time, read and written
 * back, so two editors switching different pages do not undo each other. Only the people who
 * can already change Admin → Website; the database also refuses Home, Privacy and any typo,
 * and records the change in Recent changes. Visitors see it within about ten minutes (the
 * edge cache); there is no purge on save (docs/decisions/2026-10-25-hiding-public-pages.md).
 */
export async function setPublicPageHidden(entry: string, hide: boolean, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.setPublicPageHidden", write(t), { id: requestId, action: "website.setPublicPageHidden", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!hideableEntries().includes(entry)) return refuse(t.admin.website.visibility.errors.unknown);

    const { data, error: readError } = await supabase
      .from("site_content")
      .select("hidden_public_pages")
      .eq("id", true)
      .limit(1)
      .returns<{ hidden_public_pages: string[] }[]>();
    if (readError) return refuse(readError.message);
    const current = data?.[0]?.hidden_public_pages ?? [];
    const next = hide ? [...new Set([...current, entry])] : current.filter((e) => e !== entry);

    if (next.length !== current.length) {
      const { data, error } = await supabase.from("site_content").update({ hidden_public_pages: next }).eq("id", true).select("id");
      if (error) return refuse(error.message);
      if (!data?.length) return refuse(t.admin.website.noRow);
    }

    revalidateWebsitePages();
    revalidatePath("/about");
    revalidatePath("/campaigns");
    revalidatePath("/friends");
    revalidatePath("/services/sterilisation");
    revalidatePath("/sitemap.xml");
    return { ok: true };
  });
}

/**
 * Take a project story off /our-work from the Website admin page. The
 * reverse of the "Show on website" tick on /projects/[id], kept here as a
 * separate admin-only action so an admin can pull something quickly
 * without finding the folder in the tree; the folder itself is untouched
 * and staff can re-publish it from there.
 */
export async function unpublishProject(
  folderId: string,
  requestId: string,
): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.unpublishProject", write(t), { id: requestId, action: "website.unpublishProject", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const { data, error } = await supabase
      .from("project_folders")
      .update({ is_public: false })
      .eq("id", folderId)
      .select("id")
      .returns<{ id: string }[]>();

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.published.notFound);

    revalidateWebsitePages();
    revalidatePath("/our-work");
    revalidatePath(`/our-work/${folderId}`);
    revalidatePath(`/projects/${folderId}`);
    return { ok: true, success: t.admin.website.published.removed };
  });
}

/**
 * The form's Thai boxes (`tagline_th` and kin) are not columns any more (0600): each lands in `site_content.labels` under its English
 * column, keeping every other key and language. The result is one patch of real columns, so a draft (0315) applies it the same way.
 */
async function foldThaiIntoLabels(
  supabase: Awaited<ReturnType<typeof createClient>>,
  patch: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const read = await readCurrentLabels(supabase.from("site_content").select("labels").eq("id", true).maybeSingle<{ labels: Labels }>());
  // A failed read must stop the save: merging into {} would drop every other language of the whole site.
  if (read.error) throw new Error(read.error);
  let labels: NonNullable<Labels> = read.labels ?? {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) {
    if (key.startsWith("labels:")) labels = withLabelValues(labels, key.slice(7), value as LabelValues);
    else rest[key] = value;
  }
  return { ...rest, labels };
}

/**
 * The checked columns of the home-page settings form, shared by the save that publishes (updateSiteContent) and the one
 * that drafts (proposeSiteContent) so the two cannot disagree about what a valid form is. Returns the column patch
 * or the refusal text.
 */
async function siteContentPatch(
  formData: FormData,
  t: Awaited<ReturnType<typeof getT>>["t"],
): Promise<{ patch: Record<string, unknown> } | { error: string }> {
    const text = (name: string) => (formData.get(name) as string | null)?.trim() ?? "";
    const optional = (name: string) => text(name) || null;

    // The form checks these as they are typed; this is the same rule again
    // for a request that skipped the form. The database's own check (0080)
    // is looser on purpose — see src/lib/links/validate.ts. The WhatsApp
    // check also turns "+66 81 234 5678" into the digits 0092 stores.
    const s = t.admin.website.settings;
    const links = [
      ["facebook_url", s.facebookUrl, checkFacebookUrl, FACEBOOK_HOSTS],
      ["instagram_url", s.instagramUrl, checkInstagramUrl, INSTAGRAM_HOSTS],
      ["x_url", s.xUrl, checkXUrl, X_HOSTS],
      ["messenger_url", s.messengerUrl, checkMessengerUrl, MESSENGER_HOSTS],
      // Any https host: maps.app.goo.gl and google.com/maps both appear.
      ["contact_map_url", s.contactMapUrl, (v: string) => checkHttpsUrl(v), undefined],
    ] as const;
    const checked: Record<string, string | null> = {};
    for (const [name, label, check, hosts] of links) {
      const result = check(text(name));
      if (!result.ok) return { error: `${label}: ${linkErrorText(t.linkErrors, result, hosts)}` };
      checked[name] = result.url;
    }
    // A map link that 404s at Google (a retired goo.gl link, a typo in a
    // short link) is refused here rather than published in the footer.
    if (checked.contact_map_url && !(await mapLinkLeadsSomewhere(checked.contact_map_url))) {
      return { error: `${s.contactMapUrl}: ${s.contactMapUrlDead}` };
    }
    const whatsapp = checkWhatsAppNumber(text("whatsapp_number"));
    if (!whatsapp.ok) return { error: `${s.whatsappNumber}: ${t.linkErrors.whatsappNumber}` };

    // The picker's whole order, comma-separated. Unknown names are dropped
    // and repeats collapsed; whether a channel has a value is not checked
    // here, so clearing a link never makes this save fail (0111).
    const preferred = [
      ...new Set(text("preferred_channels").split(",").map((c) => c.trim()).filter(isContactChannel)),
    ];

    // "Where your gift goes" (0237): all or nothing, so the Donate page never
    // shows half a table. Blank everywhere clears it.
    const giftFields = ["food", "vet", "sterilisation", "running"] as const;
    const giftRaw = giftFields.map((k) => text(`gift_split_${k}`));
    const giftYear = text("gift_split_year");
    const giftUnit = text("gift_split_unit");
    const giftAny = Boolean(giftYear || giftRaw.some(Boolean));
    let gift: Record<string, number | string | null> = {
      gift_split_year: null,
      gift_split_unit: null,
      gift_split_food: null,
      gift_split_vet: null,
      gift_split_sterilisation: null,
      gift_split_running: null,
    };
    if (giftAny) {
      const year = Number(giftYear);
      const amounts = giftRaw.map((v) => Number(v.replace(/,/g, "")));
      if (
        !Number.isInteger(year) || year < 2000 || year > 2100 ||
        (giftUnit !== "percent" && giftUnit !== "baht") ||
        giftRaw.some((v) => !v) || amounts.some((n) => !Number.isFinite(n) || n < 0) ||
        (giftUnit === "percent" && amounts.some((n) => n > 100))
      ) {
        return { error: s.giftSplitInvalid };
      }
      gift = {
        gift_split_year: year,
        gift_split_unit: giftUnit,
        gift_split_food: amounts[0],
        gift_split_vet: amounts[1],
        gift_split_sterilisation: amounts[2],
        gift_split_running: amounts[3],
      };
    }

    return {
      patch: {
        tagline: text("tagline"),
        "labels:tagline": labelValuesFromForm(formData, "tagline"),
        hero_eyebrow: optional("hero_eyebrow"),
        "labels:hero_eyebrow": labelValuesFromForm(formData, "hero_eyebrow"),
        hero_place: optional("hero_place"),
        "labels:hero_place": labelValuesFromForm(formData, "hero_place"),
        hero_heading: optional("hero_heading"),
        "labels:hero_heading": labelValuesFromForm(formData, "hero_heading"),
        colour_scheme: parseSiteTheme(formData.get("colour_scheme")),
        footer_name: optional("footer_name"),
        "labels:footer_name": labelValuesFromForm(formData, "footer_name"),
        meta_title: optional("meta_title"),
        "labels:meta_title": labelValuesFromForm(formData, "meta_title"),
        share_description: optional("share_description"),
        "labels:share_description": labelValuesFromForm(formData, "share_description"),
        hero_alt: text("hero_alt"),
        "labels:hero_alt": labelValuesFromForm(formData, "hero_alt"),
        visiting_hours: optional("visiting_hours"),
        "labels:visiting_hours": labelValuesFromForm(formData, "visiting_hours"),
        contact_email: optional("contact_email"),
        contact_address: optional("contact_address"),
        "labels:contact_address": labelValuesFromForm(formData, "contact_address"),
        registration_text: optional("registration_text"),
        "labels:registration_text": labelValuesFromForm(formData, "registration_text"),
        ...gift,
        contact_phone: optional("contact_phone"),
        contact_line: optional("contact_line"),
        preferred_channels: preferred,
        ...checked,
        whatsapp_number: whatsapp.number,
      },
    };
}

export async function updateSiteContent(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.updateSiteContent", write(t), { id: writeRequestIdFrom(formData), action: "website.updateSiteContent", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const built = await siteContentPatch(formData, t);
    if ("error" in built) return refuse(built.error);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("site_content")
      .update({
        ...(await foldThaiIntoLabels(supabase, built.patch)),
        updated_at: new Date().toISOString(),
        updated_by: user?.id ?? null,
      })
      .eq("id", true).select("id");

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    revalidateWebsitePages();
    return { ok: true, success: t.common.saved };
  });
}

/**
 * Creates the one site_content row when a database has none (#ipf1z b). Inserts { id: true } only: every other column has a
 * default, and the old 0018 seed is NOT replayed. Asks website.content, which admin_insert_site_content (0344) asks. The
 * singleton is kept by the table (primary key and check (id)), so pressing it twice cannot make a second row.
 */
export async function createSiteContentRow(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.createSiteContentRow", write(t), { id: writeRequestIdFrom(formData), action: "website.createSiteContentRow", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const { error } = await supabase.from("site_content").insert({ id: true });
    // 23505: someone else created it a moment ago. The goal is met, so say saved.
    if (error && error.code !== "23505") return refuse(error.message);

    revalidateWebsitePages();
    return { ok: true, success: t.common.saved };
  });
}

/**
 * Proposes the home-page settings instead of publishing them (0315). Asks website.propose, which propose_website_draft()
 * asks; site_content has one row, so the draft is keyed 'site' and a second proposal replaces the first. The live page does
 * not change until someone holding website.approve publishes it in the approval portal.
 */
export async function proposeSiteContent(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.proposeSiteContent", write(t), { id: writeRequestIdFrom(formData), action: "website.proposeSiteContent", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.propose")) return refuse(t.admin.security.errors.adminAccessRequired);
    const built = await siteContentPatch(formData, t);
    if ("error" in built) return refuse(built.error);
    const { error } = await supabase.rpc("propose_website_draft", {
      p_target: "site_content",
      p_row_key: "site",
      p_patch: await foldThaiIntoLabels(supabase, built.patch),
    });
    if (error) return dbRefusal("website.proposeSiteContent", error, t);
    revalidatePath("/photos/approve");
    return { ok: true, success: t.admin.website.pages.proposed };
  });
}

/**
 * The typical-clinic-visit estimate (0071) — the flat figure the cashflow
 * forecast stands in for a booked-but-not-yet-invoiced visit. Its own
 * action rather than a field on updateSiteContent: it is an operational
 * number, not website copy, and only the forecast reads it, so saving it
 * has no reason to revalidate every public page.
 *
 * Blank clears it back to "not priced yet", which the forecast shows as a
 * gap. A zero would read as "clinic visits are free".
 */
export async function updateClinicVisitEstimate(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.updateClinicVisitEstimate", write(t), { id: writeRequestIdFrom(formData), action: "website.updateClinicVisitEstimate", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const estimate = parseBahtAmount(formData.get("clinicVisitEstimate") as string | null);
    if (!estimate.ok) return refuse(t.admin.website.vetVisit.invalid);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("site_content")
      .update({
        clinic_visit_estimate: estimate.value,
        updated_at: new Date().toISOString(),
        updated_by: user?.id ?? null,
      })
      .eq("id", true).select("id");

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    revalidatePath("/admin/website");
    // The forecast page reads this figure (next branch); it is not on any
    // public page, so revalidateWebsitePages() is deliberately not called.
    revalidatePath("/management/cashflow");
    return { ok: true, success: t.common.saved };
  });
}

/**
 * One of the site's long-form pages (0059). The slug set is fixed by the
 * app; only the words change. The queueing trigger re-queues the page's
 * translations when the title or body changes.
 */
export async function updateSitePage(
  slug: SitePageSlug,
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.updateSitePage", write(t), { id: writeRequestIdFrom(formData), action: "website.updateSitePage", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!isSitePageSlug(slug)) return refuse(t.admin.website.pages.unknownPage);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const title = (formData.get("title") as string | null)?.trim() ?? "";
    if (!title) return refuse(t.admin.website.pages.titleRequired);

    const { error } = await supabase
      .from("site_pages")
      .update({
        title,
        body: (formData.get("body") as string | null)?.trim() ?? "",
        updated_at: new Date().toISOString(),
        updated_by: user?.id ?? null,
      })
      .eq("slug", slug);

    if (error) return refuse(error.message);

    revalidateWebsitePages();
    revalidatePath("/management/translations");
    return { ok: true, success: t.common.saved };
  });
}

/**
 * Proposes a change to one of the site's long-form pages instead of publishing it (0315). Asks website.propose, which
 * propose_website_draft() asks; the live page does not change until someone holding website.approve publishes the draft
 * in the approval portal.
 */
export async function proposeSitePage(
  slug: SitePageSlug,
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.proposeSitePage", write(t), { id: writeRequestIdFrom(formData), action: "website.proposeSitePage", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.propose")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!isSitePageSlug(slug)) return refuse(t.admin.website.pages.unknownPage);
    const title = (formData.get("title") as string | null)?.trim() ?? "";
    if (!title) return refuse(t.admin.website.pages.titleRequired);
    const { error } = await supabase.rpc("propose_website_draft", {
      p_target: "site_pages",
      p_row_key: slug,
      p_patch: { title, body: (formData.get("body") as string | null)?.trim() ?? "" },
    });
    if (error) return dbRefusal("website.proposeSitePage", error, t);
    revalidatePath("/photos/approve");
    return { ok: true, success: t.admin.website.pages.proposed };
  });
}

/**
 * Set (or clear, with null) the "Pet of the week" on the home page. The
 * choice is checked against public_resident_profiles so only a resident the
 * public adoption pages already show can be featured — the same rule the
 * home page applies when it renders the card.
 */
export async function setFeaturedResident(
  residentId: string | null,
  requestId: string,
): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.setFeaturedResident", write(t), { id: requestId, action: "website.setFeaturedResident", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);


    if (residentId) {
      const { data: visible, error: lookupError } = await supabase
        .from("public_resident_profiles")
        .select("id")
        .eq("id", residentId)
        .limit(1)
        .returns<{ id: string }[]>();
      if (lookupError) return refuse(lookupError.message);
      if (!visible?.length) return refuse(t.admin.website.featured.notPublic);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("site_content")
      .update({
        featured_resident_id: residentId,
        updated_at: new Date().toISOString(),
        updated_by: user?.id ?? null,
      })
      .eq("id", true).select("id");

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    revalidateWebsitePages();
    return {
      ok: true,
      success: residentId
        ? t.admin.website.featured.updated
        : t.admin.website.featured.cleared,
    };
  });
}

async function uploadToWebsiteFolder(file: File) {
  const { t } = await getT();
  if (!WEBSITE_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      t.admin.website.errors.unsupportedFileType(file.type || "unknown"),
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(t.admin.website.errors.fileTooLarge);
  }
  // The type above is the browser's guess from the name; the bytes decide.
  // A zero-filled "mid3.jpg" became the hero on 2026-09-25 (file-signature.ts).
  const mimeType = await checkFileSignature(file, WEBSITE_IMAGE_MIME_TYPES);
  if (!mimeType) {
    throw new Error(t.uploads.notReadable(file.name, formatNames(WEBSITE_IMAGE_MIME_TYPES)));
  }

  const rootId = await driveRootFolderId();
  if (!rootId) throw new Error(t.admin.website.errors.driveNotConfigured);

  const drive = getDriveClient();
  const folderId = await findOrCreateFolder(drive, rootId, WEBSITE_FOLDER);
  const fileId = await uploadImageToFolder(drive, folderId, {
    name: file.name,
    mimeType,
    content: file,
  });
  // Read it back before anything points at it or the old photo is trashed.
  try {
    await confirmUploaded(drive, fileId, file.size);
  } catch (err) {
    console.error("Website upload did not land whole:", err);
    await trashInDrive(fileId);
    throw new Error(t.admin.website.errors.uploadFailed);
  }
  return fileId;
}

/**
 * Moves a replaced or removed Website photo to Drive's trash, not a
 * permanent delete: replacing the hero on 2026-09-25 deleted the only copy
 * of the real photo, so a bad replacement could not be undone. The trash
 * keeps it for 30 days (docs/decisions.md, 2026-09-26).
 */
async function trashInDrive(fileId: string) {
  try {
    await getDriveClient().trashFile(fileId);
  } catch {
    // Best-effort — an orphaned Drive file is a minor cleanup issue, not
    // worth failing the user-facing action over (same call this project
    // already makes for resident photos, see residents/[id]/photos/actions.ts).
  }
}

export async function uploadHeroPhoto(formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.uploadHeroPhoto", write(t), { id: writeRequestIdFrom(formData), action: "website.uploadHeroPhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return refuse(t.admin.website.errors.noFile);
    }

    // No description is asked here: the hero reads its alt text from site_content.hero_alt (Home page tab, website.content),
    // which this form never sent, so asking for one made Replace photo refuse every time.

    let driveFileId: string;
    try {
      driveFileId = await uploadToWebsiteFolder(file);
    } catch (err) {
      return refuse(await driveErrorMessage(err, t.admin.website.errors.uploadFailed));
    }

    const { data: current } = await supabase
      .from("site_content")
      .select("hero_drive_file_id")
      .eq("id", true)
      .limit(1)
      .returns<{ hero_drive_file_id: string | null }[]>();

    // A function, not a direct update: it asks website.gallery itself (0274), so the card is the only gate.
    const { error } = await supabase.rpc("set_hero_photo", { p_drive_file_id: driveFileId });

    if (error) return dbRefusal("website.setHeroPhoto", error, t);

    const previousFileId = current?.[0]?.hero_drive_file_id;
    if (previousFileId) await trashInDrive(previousFileId);

    revalidateWebsitePages();
    return { ok: true, success: t.admin.website.hero.updated };
  });
}

export async function removeHeroPhoto(requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.removeHeroPhoto", write(t), { id: requestId, action: "website.removeHeroPhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const { data: current } = await supabase
      .from("site_content")
      .select("hero_drive_file_id")
      .eq("id", true)
      .limit(1)
      .returns<{ hero_drive_file_id: string | null }[]>();

    const { error } = await supabase.rpc("set_hero_photo", { p_drive_file_id: null });

    if (error) return dbRefusal("website.setHeroPhoto", error, t);

    const previousFileId = current?.[0]?.hero_drive_file_id;
    if (previousFileId) await trashInDrive(previousFileId);

    revalidateWebsitePages();
    return { ok: true };
  });
}

/** Reads this shelter's logo id back; null when none is set or the row is missing. */
async function readLogoId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase
    .from("site_content")
    .select("logo_drive_file_id")
    .eq("id", true)
    .limit(1)
    .returns<{ logo_drive_file_id: string | null }[]>();
  return { error, row: data?.[0] ?? null };
}

/**
 * The shelter's own logo, set directly like the hero (not queued for approval). set_shelter_logo() asks website.gallery
 * itself (0429); it updates nothing and says nothing when the shelter has no site_content row, so the value is read back
 * and a save that did not land is reported, never shown as success.
 */
export async function uploadShelterLogo(formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.uploadShelterLogo", write(t), { id: writeRequestIdFrom(formData), action: "website.uploadShelterLogo", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return refuse(t.admin.website.errors.noFile);
    }

    if (file.size > MAX_LOGO_BYTES) return refuse(t.admin.website.logo.tooLarge);

    const before = await readLogoId(supabase);
    if (before.error || !before.row) return refuse(t.admin.website.logo.noRow);

    let driveFileId: string;
    try {
      driveFileId = await uploadToWebsiteFolder(file);
    } catch (err) {
      return refuse(await driveErrorMessage(err, t.admin.website.errors.uploadFailed));
    }

    const { error } = await supabase.rpc("set_shelter_logo", { p_drive_file_id: driveFileId });
    if (error) {
      await trashInDrive(driveFileId);
      return dbRefusal("website.setShelterLogo", error, t);
    }

    const after = await readLogoId(supabase);
    if (after.row?.logo_drive_file_id !== driveFileId) {
      await trashInDrive(driveFileId);
      return refuse(t.admin.website.logo.notSaved);
    }

    const previousFileId = before.row.logo_drive_file_id;
    if (previousFileId) await trashInDrive(previousFileId);

    await forgetLoginLogo();
    revalidateWebsitePages();
    return { ok: true, success: t.admin.website.logo.updated };
  });
}

export async function removeShelterLogo(requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.removeShelterLogo", write(t), { id: requestId, action: "website.removeShelterLogo", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const before = await readLogoId(supabase);
    if (before.error || !before.row) return refuse(t.admin.website.logo.noRow);

    const { error } = await supabase.rpc("set_shelter_logo", { p_drive_file_id: null });
    if (error) return dbRefusal("website.setShelterLogo", error, t);

    const after = await readLogoId(supabase);
    if (after.row?.logo_drive_file_id) return refuse(t.admin.website.logo.notSaved);

    const previousFileId = before.row.logo_drive_file_id;
    if (previousFileId) await trashInDrive(previousFileId);

    await forgetLoginLogo();
    revalidateWebsitePages();
    return { ok: true };
  });
}

export async function uploadGalleryPhoto(formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.uploadGalleryPhoto", write(t), { id: writeRequestIdFrom(formData), action: "website.uploadGalleryPhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return refuse(t.admin.website.errors.noFile);
    }

    // A public photo needs a description for visitors who cannot see it (Lutan, 2026-10-26: "Yes ask for alt text").
    const alt = String(formData.get("alt") ?? "").trim().slice(0, 300);
    const altTh = String(formData.get("alt_th") ?? "").trim().slice(0, 300);
    if (!alt) return refuse(t.admin.website.gallery.altRequired);

    let driveFileId: string;
    try {
      driveFileId = await uploadToWebsiteFolder(file);
    } catch (err) {
      return refuse(await driveErrorMessage(err, t.admin.website.errors.uploadFailed));
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: maxRow } = await supabase
      .from("site_content_photos")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .returns<{ sort_order: number }[]>();

    const nextSortOrder = (maxRow?.[0]?.sort_order ?? -1) + 1;

    const { error } = await supabase.from("site_content_photos").insert({
      drive_file_id: driveFileId,
      alt,
      labels: altTh ? { alt: { th: altTh } } : {},
      sort_order: nextSortOrder,
      created_by: user?.id ?? null,
    });

    if (error) return refuse(error.message);

    revalidateWebsitePages();
    return { ok: true, success: t.admin.website.gallery.photoAdded };
  });
}

export async function deleteGalleryPhoto(photoId: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.deleteGalleryPhoto", write(t), { id: requestId, action: "website.deleteGalleryPhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const { data: photo } = await supabase
      .from("site_content_photos")
      .select("drive_file_id")
      .eq("id", photoId)
      .limit(1)
      .returns<{ drive_file_id: string }[]>();

    // A refused delete under RLS matches no row without an error; don't trash
    // the Drive file unless the row really went.
    const { data: deletedRows, error } = await supabase
      .from("site_content_photos")
      .delete()
      .eq("id", photoId)
      .select("id");

    if (error) return refuse(error.message);
    if (deletedRows?.length !== 1) return refuse(t.common.notAllowedToDeleteFile);

    const driveFileId = photo?.[0]?.drive_file_id;
    if (driveFileId) await trashInDrive(driveFileId);

    revalidateWebsitePages();
    return { ok: true };
  });
}

export async function moveGalleryPhoto(
  photoId: string,
  direction: "up" | "down",
  requestId: string,
): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.moveGalleryPhoto", write(t), { id: requestId, action: "website.moveGalleryPhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.gallery")) return refuse(t.admin.security.errors.adminAccessRequired);

    const { data: photos } = await supabase
      .from("site_content_photos")
      .select("id, sort_order")
      .order("sort_order", { ascending: true })
      .returns<{ id: string; sort_order: number }[]>();

    if (!photos) return { ok: true };

    const index = photos.findIndex((p) => p.id === photoId);
    const swapWith = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || swapWith < 0 || swapWith >= photos.length) return { ok: true };

    const a = photos[index];
    const b = photos[swapWith];

    const [{ error: errorA }, { error: errorB }] = await Promise.all([
      supabase
        .from("site_content_photos")
        .update({ sort_order: b.sort_order })
        .eq("id", a.id),
      supabase
        .from("site_content_photos")
        .update({ sort_order: a.sort_order })
        .eq("id", b.id),
    ]);

    if (errorA || errorB) {
      return refuse(errorA?.message ?? errorB?.message ?? t.common.failedToReorder);
    }

    revalidateWebsitePages();
    return { ok: true };
  });
}

/**
 * One impact figure's baseline (0156): the starting number and the day it is
 * true to. The public figure is that plus what the app counted after the day.
 * Both blank clears it, which takes the figure off the public page. A change
 * reaches audit_log through the table's own trigger; there is nothing to
 * write here for that.
 */
export async function updateImpactBaseline(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.updateImpactBaseline", write(t), { id: writeRequestIdFrom(formData), action: "website.updateImpactBaseline", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const text = (name: string) => (formData.get(name) as string | null)?.trim() ?? "";
    const key = text("key");
    const rawCount = text("baseline_count");
    const rawDate = text("baseline_date");
    const rawYear = text("since_year");
    const i = t.admin.website.impact;

    // The year is the Director's: blank stays null, and nothing here ever fills one in.
    let sinceYear: number | null = null;
    if (rawYear) {
      if (!/^\d{4}$/.test(rawYear)) return refuse(i.invalidYear);
      sinceYear = Number(rawYear);
      if (sinceYear < 1990 || sinceYear > 2100) return refuse(i.invalidYear);
    }

    if (!rawCount && !rawDate) {
      // Cleared: both null, which the table's pair check requires together.
    } else if (!rawCount || !rawDate) {
      return refuse(i.bothOrNeither);
    }

    let count: number | null = null;
    if (rawCount) {
      if (!/^\d{1,9}$/.test(rawCount)) return refuse(i.invalidCount);
      count = Number(rawCount);
    }
    let date: string | null = null;
    if (rawDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(Date.parse(rawDate))) {
        return refuse(i.invalidDate);
      }
      // A baseline "to the future" would hide adoptions from the live count.
      if (rawDate > todayIso()) return refuse(i.futureDate);
      date = rawDate;
    }

    const { data, error } = await supabase
      .from("impact_baselines")
      .update({ baseline_count: count, baseline_date: date, since_year: sinceYear })
      .eq("key", key)
      .select("key")
      .returns<{ key: string }[]>();

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(i.notFound);

    revalidatePath("/admin/website");
    revalidatePath("/");
    return { ok: true, success: t.common.saved };
  });
}

/** The four live counts on the homepage band (public_stat_switches, 0328). */
const LIVE_STAT_KEYS = ["in_care", "adopted_this_year", "in_foster", "in_treatment"] as const;

/**
 * Switch one statistic on or off the public homepage (0328). A lifetime figure is a column on its
 * impact_baselines row; a live count is a row of public_stat_switches. Either way only the flag
 * changes: the baseline, its date and the year are never touched. Both tables are audited, so the
 * change reaches Settings -> Recent changes. Asks website.content at edit, like the baseline save.
 */
export async function setStatisticShown(
  kind: "figure" | "live",
  key: string,
  shown: boolean,
  requestId: string,
): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.setStatisticShown", write(t), { id: requestId, action: "website.setStatisticShown", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (kind === "live" && !(LIVE_STAT_KEYS as readonly string[]).includes(key)) {
      return refuse(t.admin.website.impact.notFound);
    }
    const { data, error } =
      kind === "live"
        ? await supabase.from("public_stat_switches").update({ show_on_website: shown }).eq("key", key).select("key").returns<{ key: string }[]>()
        : await supabase.from("impact_baselines").update({ show_on_website: shown }).eq("key", key).select("key").returns<{ key: string }[]>();
    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.impact.notFound);
    revalidatePath("/admin/website");
    revalidatePath("/");
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Ways to give (0191 donation_channels): Settings -> Website -> Donate
// ---------------------------------------------------------------------------

/** Which detail fields each way keeps; the rest are stored as null so nothing stale is shown. */
const WAY_FIELDS: Record<DonationWay, readonly string[]> = {
  paypal: ["url"],
  donorbox: ["url"],
  wise: ["url"],
  bank_transfer: ["bank_name", "account_name", "account_number"],
  promptpay: ["account_name", "promptpay_id"],
  other: ["url"],
};

function revalidateDonate() {
  revalidatePath("/admin/website");
  revalidatePath("/donate");
}

/**
 * Add a way to give (no `id`) or change one (with `id`; its kind cannot be
 * changed - delete it and add the other kind). Links are checked here with the
 * same rule the database repeats, so a wrong-company link never reaches it.
 */
export async function saveDonationChannel(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.saveDonationChannel", write(t), { id: writeRequestIdFrom(formData), action: "website.saveDonationChannel", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const d = t.admin.website.donate;

    const text = (name: string) => (formData.get(name) as string | null)?.trim() ?? "";
    const id = text("id");
    const way = text("way");
    if (!isDonationWay(way)) return refuse(d.errors.unknownWay);

    const label = text("label");
    if (!label) return refuse(d.errors.labelRequired);

    const fields: Record<string, string | null> = {
      url: null,
      bank_name: null,
      account_name: null,
      account_number: null,
      promptpay_id: null,
    };
    for (const name of WAY_FIELDS[way]) fields[name] = text(name) || null;

    if (WAY_FIELDS[way].includes("url")) {
      if (fields.url === null) return refuse(d.errors.linkRequired);
      const check = checkDonationUrl(way, fields.url);
      if (!check.ok) {
        const domains = DONATION_DOMAINS[way];
        return refuse(
          linkErrorText(t.linkErrors, check, domains ? [domains] : undefined) ?? d.errors.linkRequired,
        );
      }
      fields.url = check.url;
    }
    if (way === "bank_transfer" && !fields.account_number) return refuse(d.errors.accountRequired);
    if (way === "promptpay" && !fields.promptpay_id) return refuse(d.errors.promptpayRequired);

    const row = { way, label, note: text("note") || null, ...fields };

    if (id) {
      const { data, error } = await supabase
        .from("donation_channels")
        .update(row)
        .eq("id", id)
        .eq("way", way)
        .select("id")
        .returns<{ id: string }[]>();
      if (error) return refuse(error.message);
      if (!data?.length) return refuse(d.errors.notFound);
    } else {
      const { data: last, error: readError } = await supabase
        .from("donation_channels")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .returns<{ sort_order: number }[]>();
      if (readError) return refuse(readError.message);
      const { error } = await supabase
        .from("donation_channels")
        .insert({ ...row, sort_order: (last?.[0]?.sort_order ?? 0) + 1 });
      if (error) return refuse(error.message);
      revalidateDonate();
      return { ok: true, success: d.addedNamed(label) };
    }

    revalidateDonate();
    return { ok: true, success: t.common.saved };
  });
}

/** Show or hide a way on /donate. Hiding keeps everything typed. */
export async function setDonationChannelShown(id: string, shown: boolean, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.setDonationChannelShown", write(t), { id: requestId, action: "website.setDonationChannelShown", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data, error } = await supabase
      .from("donation_channels")
      .update({ shown })
      .eq("id", id)
      .select("id")
      .returns<{ id: string }[]>();
    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.donate.errors.notFound);
    revalidateDonate();
    return { ok: true };
  });
}

/** Move a way one place up or down; the order is renumbered so equal numbers never stick. */
export async function moveDonationChannel(id: string, direction: "up" | "down", requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.moveDonationChannel", write(t), { id: requestId, action: "website.moveDonationChannel", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data, error } = await supabase
      .from("donation_channels")
      .select("id, sort_order")
      .order("sort_order")
      .order("created_at")
      .returns<{ id: string; sort_order: number }[]>();
    if (error) return refuse(error.message);
    const ids = (data ?? []).map((r) => r.id);
    const from = ids.indexOf(id);
    if (from === -1) return refuse(t.admin.website.donate.errors.notFound);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= ids.length) return { ok: true };
    [ids[from], ids[to]] = [ids[to], ids[from]];
    for (const [index, rowId] of ids.entries()) {
      const { error: updateError } = await supabase
        .from("donation_channels")
        .update({ sort_order: index + 1 })
        .eq("id", rowId);
      if (updateError) return refuse(updateError.message);
    }
    revalidateDonate();
    return { ok: true };
  });
}

export async function deleteDonationChannel(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.deleteDonationChannel", write(t), { id: requestId, action: "website.deleteDonationChannel", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data: current } = await supabase
      .from("donation_channels")
      .select("qr_drive_file_id")
      .eq("id", id)
      .limit(1)
      .returns<{ qr_drive_file_id: string | null }[]>();
    const { error } = await supabase.from("donation_channels").delete().eq("id", id);
    if (error) return refuse(error.message);
    const qr = current?.[0]?.qr_drive_file_id;
    if (qr) await trashInDrive(qr);
    revalidateDonate();
    return { ok: true };
  });
}

/** The PromptPay QR picture for a PromptPay way. Replaces the old one (to Drive's trash). */
export async function uploadDonationQr(formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.uploadDonationQr", write(t), { id: writeRequestIdFrom(formData), action: "website.uploadDonationQr", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const id = (formData.get("id") as string | null)?.trim() ?? "";
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return refuse(t.admin.website.errors.noFile);

    const { data: current } = await supabase
      .from("donation_channels")
      .select("way, qr_drive_file_id")
      .eq("id", id)
      .limit(1)
      .returns<{ way: string; qr_drive_file_id: string | null }[]>();
    if (!current?.length) return refuse(t.admin.website.donate.errors.notFound);
    if (current[0].way !== "promptpay") return refuse(t.admin.website.donate.errors.qrPromptpayOnly);

    let driveFileId: string;
    try {
      driveFileId = await uploadToWebsiteFolder(file);
    } catch (err) {
      return refuse(await driveErrorMessage(err, t.admin.website.errors.uploadFailed));
    }
    const { error } = await supabase
      .from("donation_channels")
      .update({ qr_drive_file_id: driveFileId })
      .eq("id", id);
    if (error) return refuse(error.message);
    if (current[0].qr_drive_file_id) await trashInDrive(current[0].qr_drive_file_id);
    revalidateDonate();
    return { ok: true, success: t.admin.website.donate.qrUpdated };
  });
}

export async function removeDonationQr(id: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.removeDonationQr", write(t), { id: requestId, action: "website.removeDonationQr", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    const { data: current } = await supabase
      .from("donation_channels")
      .select("qr_drive_file_id")
      .eq("id", id)
      .limit(1)
      .returns<{ qr_drive_file_id: string | null }[]>();
    const { error } = await supabase.from("donation_channels").update({ qr_drive_file_id: null }).eq("id", id);
    if (error) return refuse(error.message);
    const qr = current?.[0]?.qr_drive_file_id;
    if (qr) await trashInDrive(qr);
    revalidateDonate();
    return { ok: true };
  });
}

/**
 * The pages that take a photo beside the heading (0200), listed once in
 * src/lib/site/pages.ts: the edit page draws its photo section from the same list these
 * actions validate against, so the two can't drift.
 */
const PAGE_PHOTO_PAGES: readonly string[] = PAGE_PHOTO_SLUGS;

export async function uploadPagePhoto(page: string, formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.uploadPagePhoto", write(t), { id: writeRequestIdFrom(formData), action: "website.uploadPagePhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!PAGE_PHOTO_PAGES.includes(page)) return refuse(t.common.somethingWentWrong("page-photo"));

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return refuse(t.admin.website.errors.noFile);
    }

    let driveFileId: string;
    try {
      driveFileId = await uploadToWebsiteFolder(file);
    } catch (err) {
      return refuse(await driveErrorMessage(err, t.admin.website.errors.uploadFailed));
    }

    const column = `${page}_photo_drive_file_id`;
    const { data: current } = await supabase
      .from("site_content")
      .select(column)
      .eq("id", true)
      .limit(1)
      .returns<Record<string, string | null>[]>();

    const { data, error } = await supabase
      .from("site_content")
      .update({ [column]: driveFileId })
      .eq("id", true).select("id");

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    const previousFileId = current?.[0]?.[column];
    if (previousFileId) await trashInDrive(previousFileId);

    revalidateWebsitePages();
    return { ok: true, success: t.admin.website.pagePhotos.updated };
  });
}

export async function removePagePhoto(page: string, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.removePagePhoto", write(t), { id: requestId, action: "website.removePagePhoto", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!PAGE_PHOTO_PAGES.includes(page)) return refuse(t.common.somethingWentWrong("page-photo"));

    const column = `${page}_photo_drive_file_id`;
    const { data: current } = await supabase
      .from("site_content")
      .select(column)
      .eq("id", true)
      .limit(1)
      .returns<Record<string, string | null>[]>();

    const { data, error } = await supabase
      .from("site_content")
      .update({ [column]: null })
      .eq("id", true).select("id");

    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    const previousFileId = current?.[0]?.[column];
    if (previousFileId) await trashInDrive(previousFileId);

    revalidateWebsitePages();
    return { ok: true };
  });
}

export async function savePagePhotoAlt(page: string, formData: FormData): Promise<ActionResult<{ success: string }>> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.savePagePhotoAlt", write(t), { id: writeRequestIdFrom(formData), action: "website.savePagePhotoAlt", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);
    if (!PAGE_PHOTO_PAGES.includes(page)) return refuse(t.common.somethingWentWrong("page-photo"));

    const clean = (name: string) => {
      const v = String(formData.get(name) ?? "").trim().slice(0, 300);
      return v === "" ? null : v;
    };
    // Merge the Thai key into labels so other languages' keys survive (0506's trigger copies it to _th).
    const altKey = `${page}_photo_alt`;
    const cur = await readCurrentLabels(supabase.from("site_content").select("labels").eq("id", true).maybeSingle<{ labels: Labels }>());
    if (cur.error) return refuse(cur.error);
    const { th: _oldTh, ...altRest } = cur?.labels?.[altKey] ?? {};
    const altTh = clean("alt_th");
    const { data, error } = await supabase
      .from("site_content")
      .update({ [altKey]: clean("alt"), labels: { ...cur?.labels, [altKey]: { ...altRest, ...(altTh ? { th: altTh } : {}) } } })
      .eq("id", true).select("id");
    if (error) return refuse(error.message);
    if (!data?.length) return refuse(t.admin.website.noRow);

    revalidateWebsitePages();
    return { ok: true, success: t.common.saved };
  });
}

/**
 * The languages this shelter publishes in (shelters.languages, 0490). set_shelter_languages() asks website.content
 * itself (0630) and always keeps 'en'; the list is read back so a save that did not land is reported.
 */
// (locales and defaultLocale come from the shared list so a fourth language needs no edit here)
export async function saveShelterLanguages(
  _state: SiteContentFormState,
  formData: FormData,
): Promise<SiteContentFormState> {
  const { t } = await getT();
  const supabase = await createClient();
  return runWriteAction("website.saveShelterLanguages", write(t), { id: writeRequestIdFrom(formData), action: "website.saveShelterLanguages", db: supabase }, async () => {
    if (!can(await loadPermissions(), "website.content")) return refuse(t.admin.security.errors.adminAccessRequired);

    const wanted = locales.filter((l) => l === defaultLocale || formData.get(`lang_${l}`) === "on");
    const { error } = await supabase.rpc("set_shelter_languages", { p_languages: wanted });
    if (error) return dbRefusal("website.setShelterLanguages", error, t);

    const after = await supabase.rpc("get_shelter_languages");
    const got = (after.data as string[] | null) ?? [];
    if (wanted.some((l) => !got.includes(l))) return refuse(t.admin.website.languages.notSaved);

    revalidatePath("/admin/website");
    revalidatePath("/admin/translations");
    return { ok: true, success: t.common.saved };
  });
}
