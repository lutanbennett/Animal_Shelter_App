"use server";
import { wouldLeaveNobody } from "@/lib/status/alert-recipients";
import { platformAlertPeople, setPlatformAlertMail } from "@/lib/status/alerts";
import { randomBytes } from "node:crypto";
import { hashLinkToken } from "@/lib/shelter-export-store";
import { platformUrl } from "@/lib/site-hosts";

import { revalidatePath } from "next/cache";
import { type ActionResult, databaseFailure, runWriteAction, type WriteMessages } from "@/lib/action-result";
import { hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { defaultLocale, locales } from "@/lib/i18n/locales";
import { createClient } from "@/lib/supabase/server";
import { createAuthLogin, deleteAuthLogin } from "@/lib/platform/create-login";
import { sampleContent } from "../../../scripts/lib/trial-sample-content.mjs";
import { KEEP_TABLES } from "../../../scripts/lib/keep-and-clear.mjs";
import { NEVER_WIPED } from "../../../scripts/lib/trial-shelter.mjs";
import { getAppEnv } from "@/lib/app-env";
import { attachDomain, detachDomain, detachDomainById, type DomainFailure } from "@/lib/platform/worker-domains";

/*
 * Add and remove a product administrator (#shmgt). The checks here are the courtesy: the database is the
 * security. 0411's policies answer is_product_admin() for insert and delete and a restrictive policy demands
 * aal2 on both, so a press that gets past these checks by a forged request is still refused there.
 * Both go through the signed-in client; no service role is used (docs/decisions/2026-11-18-product-admin-screen.md).
 */

const write = (t: Dictionary): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An address is one exact login: no wildcards (the database refuses them too, 0417). Returns the cleaned address or null. */
function cleanEmail(raw: string): string | null {
  const v = raw.trim();
  // The database refuses % _ * as well (a wildcard cannot become a search) and answers 22023.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
}

/** Whether a login has this exact address: one yes/no, product administrator at aal2 only (0417). Never a list, never a near match. */
export async function loginExists(email: string): Promise<{ ok: boolean; exists?: boolean; error?: string }> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
  const addr = cleanEmail(email);
  if (!addr) return { ok: false, error: e.badId };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_login_exists", { p_email: addr });
  if (error) return { ok: false, error: error.code === "42501" ? e.refused("the login check") : e.badId };
  return { ok: true, exists: data === true };
}

export async function addProductAdmin(email: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.add", write(t), { id: requestId, action: "productAdmin.add", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const addr = cleanEmail(email);
    if (!addr) return { ok: false, error: e.badId };
    const { error } = await supabase.rpc("product_admin_add_by_email", { p_email: addr });
    if (error) {
      const msg = shelterError(e, error.code, e.noLoginForAddress, e.noLoginForAddress, "adding that product administrator");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.add", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** #almut: a product administrator's "Gets system alerts by email" switch. Who is mailed, nothing else. */
export async function saveProductAlertMail(userId: string, on: boolean, confirmedLast: boolean, requestId: string): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
  const supabase = await createClient();
  return runWriteAction("productAdmin.alertMail", write(t), { id: requestId, action: "productAdmin.alertMail", db: supabase }, async () => {
    const people = await platformAlertPeople();
    if (!people.some((p) => p.userId === userId)) return { ok: false, error: e.badId };
    if (!on && !confirmedLast && wouldLeaveNobody(people, userId)) return { ok: false, error: t.admin.status.alertRecipients.lastBody };
    await setPlatformAlertMail(userId, on);
    revalidatePath("/platform/status");
    return { ok: true };
  });
}

export async function removeProductAdmin(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.remove", write(t), { id: requestId, action: "productAdmin.remove", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const {
      data: { user },
    } = await supabase.auth.getUser();
    // Not a permission: it stops the list being emptied by one press. Someone else removes you.
    if (!user || user.id === userId) return { ok: false, error: e.lastOne };
    const { error } = await supabase.from("product_admins").delete().eq("user_id", userId);
    if (error) return databaseFailure("productAdmin.remove", error, t.common);
    revalidatePath("/platform");
    return { ok: true };
  });
}

/*
 * Create a shelter, map a web address to it, remove an address (#shmgt, write half; 0414). Same pattern as
 * above: the checks here are the courtesy and the functions themselves raise for anyone who is not a product
 * administrator at aal2. They are called through the signed-in client, never the service role, so auth.uid()
 * and the JWT are the product administrator's. There is no delete or rename of a shelter and no one-step
 * move of an address, because no function does either.
 */
function shelterError(
  e: Dictionary["admin"]["productAdmin"]["errors"],
  code: string | undefined,
  on23505: string,
  on22023: string,
  what: string,
): string | null {
  // 42501 is the database refusing, not necessarily an expired second step: say what was refused (#msgtp).
  if (code === "42501") return e.refused(what);
  if (code === "23505") return on23505;
  if (code === "22023") return on22023;
  return null;
}

/**
 * A new shelter is born with <key>.<platform domain> recorded (0502). This attaches it to the Worker at once, where it is marked to
 * attach; a failure is not fatal because every deploy re-asserts marked hosts. Returns why it did not attach, or null.
 */
async function attachNewAddress(supabase: Awaited<ReturnType<typeof createClient>>, shelterId: string, t: Dictionary): Promise<string | null> {
  // The test database marks none (0502), and attaching one the next deploy would remove is no use.
  if (getAppEnv() === "dev") return null;
  const { data } = await supabase.rpc("product_admin_shelters");
  const host = ((data ?? []) as { id: string; primary_host: string | null }[]).find((x) => x.id === shelterId)?.primary_host;
  if (!host) return null;
  const live = await attachDomain(host);
  if (live.ok) return null;
  return live.kind === "noToken" ? t.admin.productAdmin.trialAttachNoToken : cloudflareFailure(t.admin.productAdmin.errors, live, host);
}

export async function createShelter(key: string, name: string, requestId: string | null): Promise<ActionResult<{ created: string; attachNote: string | null }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.createShelter", write(t), { id: requestId, action: "productAdmin.createShelter", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const { data, error } = await supabase.rpc("product_admin_create_shelter", { p_key: key.trim(), p_name: name.trim() });
    if (error) {
      if (error.code === "SH001") return { ok: false, error: e.hostHeld(error.message) };
      const msg = shelterError(e, error.code, e.shelterExists, e.badShelter, "creating the shelter");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.createShelter", error, t.common);
    }
    const attachNote = await attachNewAddress(supabase, data as string, t);
    revalidatePath("/platform");
    return { ok: true, created: name.trim(), attachNote };
  });
}

/*
 * Give a shelter its Admin role and link one existing login to it (#shadm, 0415). Same pattern: signed-in
 * client, and the functions raise for anyone who is not a product administrator at aal2. The role is given no
 * cards: Admin is decided by roles.is_admin. A login is only picked by account id, never created here (no
 * service role). 23505 on the link means already linked OR already has a main role IN THIS SHELTER (0443: a login may hold one per shelter): one sentence.
 */
export async function createShelterAdminRole(shelterId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.createAdminRole", write(t), { id: requestId, action: "productAdmin.createAdminRole", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_create_shelter_admin_role", { p_shelter: shelterId });
    if (error) {
      const msg = shelterError(e, error.code, e.adminRoleExists, e.badHost, "giving the shelter an Admin role");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.createAdminRole", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

export async function linkShelterAdmin(shelterId: string, email: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.linkAdmin", write(t), { id: requestId, action: "productAdmin.linkAdmin", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const addr = cleanEmail(email);
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    if (!addr) return { ok: false, error: e.badId };
    const { error } = await supabase.rpc("product_admin_link_shelter_admin_by_email", { p_shelter: shelterId, p_email: addr });
    if (error) {
      const msg = shelterError(e, error.code, e.loginUnavailable, e.noLoginForAddress, "linking that login");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.linkAdmin", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/*
 * Create a shelter's FIRST login and link it as its Admin (#flogn, 0425). The database is the gate: product_admin_permit_first_login
 * (signed-in client, PADMIN and aal2) answers only for a shelter whose Admin role has no login yet and an address no login has, and records it.
 * Only after that does the service role create the login, with a temporary password shown once (stored replay: a refusal). Admin gets no cards.
 * If the link fails the new login is deleted again, so nothing orphaned is left.
 */
export async function createShelterAdminLogin(
  shelterId: string,
  email: string,
  requestId: string | null,
): Promise<ActionResult<{ temporaryPassword: string; email: string }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction(
    "productAdmin.createAdminLogin",
    write(t),
    { id: requestId, action: "productAdmin.createAdminLogin", db: supabase },
    async () => {
      if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
      if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
      const addr = cleanEmail(email);
      if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
      if (!addr) return { ok: false, error: e.badId };
      const permit = await supabase.rpc("product_admin_permit_first_login", { p_shelter: shelterId, p_email: addr });
      if (permit.error) {
        const msg = shelterError(e, permit.error.code, e.firstLoginRefused, e.firstLoginRefused, "creating that login");
        return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.createAdminLogin", permit.error, t.common);
      }
      const created = await createAuthLogin(addr);
      if ("error" in created) {
        if (created.error.code === "email_exists") return { ok: false, error: e.firstLoginRefused };
        return databaseFailure("productAdmin.createAdminLogin", new Error("createUser failed: " + (created.error.code ?? "unknown")), t.common);
      }
      const linked = await supabase.rpc("product_admin_link_shelter_admin_by_email", { p_shelter: shelterId, p_email: addr });
      if (linked.error) {
        await deleteAuthLogin(created.id);
        return databaseFailure("productAdmin.createAdminLogin", linked.error, t.common);
      }
      revalidatePath("/platform");
      return { ok: true, temporaryPassword: created.temporaryPassword, email: addr };
    },
    { storedAs: () => ({ ok: false, error: e.secretShownOnce }) },
  );
}

/** Add a shelter's starting content (seed_shelter_defaults, 0416/0417): idempotent, so a repeat press changes nothing. */
export async function seedShelterDefaults(shelterId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.seedDefaults", write(t), { id: requestId, action: "productAdmin.seedDefaults", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("seed_shelter_defaults", { p_shelter: shelterId });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, "adding the starting content");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.seedDefaults", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

export async function mapShelterHost(shelterId: string, host: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.mapHost", write(t), { id: requestId, action: "productAdmin.mapHost", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_map_host", { p_shelter: shelterId, p_host: host.trim() });
    if (error) {
      if (error.code === "SH001") return { ok: false, error: e.hostHeld(error.message) };
      const msg = shelterError(e, error.code, e.hostTaken, e.badHost, "adding that web address");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.mapHost", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** Open, lock or switch off one shelter's website (product_admin_set_shelter_site, 0436; #wbopn). The deployment's PUBLIC_SITE floor still wins when more closed. */
export async function setShelterSite(shelterId: string, site: "open" | "locked" | "off", requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setSite", write(t), { id: requestId, action: "productAdmin.setSite", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId) || (site !== "open" && site !== "locked" && site !== "off")) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_shelter_site", { p_shelter: shelterId, p_site: site });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, "changing the website");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setSite", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Put every sign-in button back on a shelter's login page (#prvpk): the way back from outside for a shelter that hid the button
 * its own people use. Sets shelters.sign_in_providers to null through product_admin_set_shelter_sign_in_providers (0456), which
 * raises for anyone who is not a product administrator at aal2, like every other setter here.
 */
export async function showAllSignInButtons(shelterId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.signInAll", write(t), { id: requestId, action: "productAdmin.signInAll", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badId };
    const { error } = await supabase.rpc("product_admin_set_shelter_sign_in_providers", { p_shelter: shelterId, p_providers: null });
    if (error) {
      const msg = shelterError(e, error.code, e.badId, e.badId, "changing the sign-in buttons");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.signInAll", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

export type HostAnswer = { answers: boolean; status: number | null };

/**
 * Does this web address answer at all? (#hstau, smallest slice.) The console records a host in shelter_hosts but nothing makes it
 * answer: Cloudflare has to be told (docs/shelter-onboarding-runbook.md, Step 2). A read, run on demand from the Website tab, so it
 * keeps no state. ANY HTTP reply counts as answering, including the under-construction redirect: what it proves is that the name
 * resolves, a certificate was issued and something replied. It does not prove the reply is this app. Only a host already recorded
 * for some shelter is ever fetched, so the control cannot be aimed at an arbitrary address.
 * It changes nothing, so it asks for a product administrator and NOT the authenticator code, like the shelter list it reads. Asking for the
 * code left a finished shelter reading "Still being set up" (docs/decisions/2026-12-28-console-site-check-without-code.md).
 */
export async function checkShelterHost(host: string): Promise<ActionResult<HostAnswer>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_shelters");
  if (error) return { ok: false, error: e.badHost };
  const known = new Set(((data ?? []) as { hosts: string[] | null }[]).flatMap((s) => s.hosts ?? []));
  const h = host.trim().toLowerCase();
  if (!known.has(h) || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h)) return { ok: false, error: e.badHost };
  try {
    const res = await fetch(`https://${h}/`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(6_000), cache: "no-store" });
    return { ok: true, answers: true, status: res.status };
  } catch {
    return { ok: true, answers: false, status: null };
  }
}

/**
 * The same probe for every shelter's website at once (#hsttk), so the landing cards and the setup checklist can say whether an
 * address answers rather than ticking it off a row. ONE call from the browser after the page has drawn: one read of the shelter list,
 * then every HEAD in parallel, each capped at 6 s. The page itself never waits on it (docs/decisions/2026-11-27-console-website-truth.md).
 * Only hosts recorded for some shelter are fetched, as above; anything else is dropped, never fetched.
 */
export async function checkShelterHosts(hosts: string[]): Promise<ActionResult<{ results: Record<string, HostAnswer> }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!Array.isArray(hosts)) return { ok: false, error: e.badHost };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("product_admin_shelters");
  if (error) return { ok: false, error: e.badHost };
  const known = new Set(((data ?? []) as { hosts: string[] | null }[]).flatMap((s) => s.hosts ?? []));
  const wanted = [...new Set(hosts.map((h) => String(h).trim().toLowerCase()))].filter((h) => known.has(h)).slice(0, 200);
  const pairs = await Promise.all(
    wanted.map(async (h): Promise<[string, HostAnswer]> => {
      try {
        const res = await fetch(`https://${h}/`, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(6_000), cache: "no-store" });
        return [h, { answers: true, status: res.status }];
      } catch {
        return [h, { answers: false, status: null }];
      }
    }),
  );
  return { ok: true, results: Object.fromEntries(pairs) };
}

/**
 * Attach (or detach) one of a shelter's addresses to this environment's Worker, LIVE, and record it so the next deploy keeps it
 * (#nodep; the flag half is #hstau). ONE PRESS DOES BOTH, NEVER EITHER: a deploy deletes every custom domain absent from its
 * config (#1899), so a live attach alone goes dark at the next deploy, and a flag alone waits for a deploy only Lutan runs.
 *
 * Attach order, chosen so nothing is left half-recorded: (1) attach at Cloudflare; on refusal record nothing and show
 * Cloudflare's own answer; (2) set shelter_hosts.attach_to_worker (product_admin_set_host_attach, 0447); if that fails, detach
 * again unless the address was already attached before this press, and say so in words if the undo fails too.
 * Detach order: unset the flag first (so no deploy re-attaches it), then detach at Cloudflare; if Cloudflare refuses, say
 * that the address keeps answering until the next deploy of this environment removes it.
 * docs/decisions/2026-11-29-shelter-address-no-deploy.md.
 */
export async function setShelterHostAttach(shelterId: string, host: string, attach: boolean, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setHostAttach", write(t), { id: requestId, action: "productAdmin.setHostAttach", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId) || typeof attach !== "boolean") return { ok: false, error: e.badHost };
    const hostname = host.trim().toLowerCase();
    const say = (f: DomainFailure) => cloudflareFailure(e, f, hostname);

    // The row must exist for this shelter before anything is attached at Cloudflare.
    const { data: rows, error: readError } = await supabase.rpc("product_admin_shelters");
    if (readError) return databaseFailure("productAdmin.setHostAttach", readError, t.common);
    const mine = ((rows ?? []) as { id: string; hosts: string[] | null }[]).find((s) => s.id === shelterId);
    if (!mine?.hosts?.includes(hostname)) return { ok: false, error: e.noSuchHost };

    const setFlag = (value: boolean) => supabase.rpc("product_admin_set_host_attach", { p_shelter: shelterId, p_host: hostname, p_attach: value });

    if (attach) {
      const live = await attachDomain(hostname);
      if (!live.ok) return { ok: false, error: say(live) };
      const { error } = await setFlag(true);
      if (error) {
        const undone = live.existed ? { ok: true as const } : await detachDomainById(live.id);
        const base = shelterError(e, error.code, e.noSuchHost, e.noSuchHost, "marking that address to attach") ?? e.attachNotRecorded;
        return { ok: false, error: undone.ok ? `${base} ${e.attachUndone}` : `${base} ${e.attachUndoFailed(hostname, undone.ok ? "" : say(undone))}` };
      }
    } else {
      const { error } = await setFlag(false);
      if (error) {
        const msg = shelterError(e, error.code, e.noSuchHost, e.noSuchHost, "unmarking that address");
        return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setHostAttach", error, t.common);
      }
      const live = await detachDomain(hostname);
      if (!live.ok) {
        revalidatePath("/platform");
        return { ok: false, error: e.detachLiveFailed(hostname, say(live)) };
      }
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

function cloudflareFailure(e: Dictionary["admin"]["productAdmin"]["errors"], f: DomainFailure, host: string): string {
  switch (f.kind) {
    case "noToken":
      return e.cfNoToken;
    case "attachedElsewhere":
      return e.cfAttachedElsewhere(host, f.detail);
    case "zoneNotHeld":
      return e.cfZoneNotHeld(host, f.detail);
    case "badHost":
      return e.cfBadHost(host, f.detail);
    case "cloudflare":
      return e.cfOther(f.detail);
  }
}

export async function unmapShelterHost(host: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.unmapHost", write(t), { id: requestId, action: "productAdmin.unmapHost", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const { error } = await supabase.rpc("product_admin_unmap_host", { p_host: host });
    if (error) {
      if (error.code === "SH002") return { ok: false, error: e.platformHostKept };
      const msg = shelterError(e, error.code, e.noSuchHost, e.noSuchHost, "removing that web address");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.unmapHost", error, t.common);
    }
    // A removed address must not stay attached live (#nodep): detach it from this environment's Worker too. With no key there is
    // nothing the app could have attached, and the next deploy drops any flagged leftover, so that case is not an error.
    const hostname = host.trim().toLowerCase();
    const live = await detachDomain(hostname);
    if (!live.ok && live.kind !== "noToken") {
      revalidatePath("/platform");
      return { ok: false, error: e.detachLiveFailed(hostname, cloudflareFailure(e, live, hostname)) };
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Set a shelter's receipt series and the issuer printed on its receipts (product_admin_set_shelter_receipts, 0416; #rcpfm).
 * The series is capital letters and cannot change once set (the database answers 23505). The issuer block is the same for both
 * receipt countries (TH, US) and carries no registration or statement lines: a receipt must not claim a status nobody has
 * entered (src/lib/donations/issuer.ts), so those stay empty until a person adds them.
 */
export async function setShelterNames(shelterId: string, displayName: string, shortName: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setNames", write(t), { id: requestId, action: "productAdmin.setNames", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const full = displayName.trim();
    const short = shortName.trim();
    if (full === "" || short === "" || full.length > 120 || short.length > 60) return { ok: false, error: e.badNames };
    const { error } = await supabase.rpc("product_admin_set_shelter_names", { p_shelter: shelterId, p_display_name: full, p_short_name: short });
    if (error) {
      const msg = shelterError(e, error.code, e.badNames, e.badNames, "saving the names");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setNames", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** Rename a shelter's key (#cvkey), at any time. The database checks the shape, that it is free, and that it is not the reserved fallback key. */
export async function setShelterKey(shelterId: string, key: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setKey", write(t), { id: requestId, action: "productAdmin.setKey", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_shelter_key", { p_shelter: shelterId, p_key: key.trim() });
    if (error) {
      const msg = shelterError(e, error.code, p.keyTaken, p.keyBad, "renaming the key");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setKey", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** The storage gauge's allocation (0496, #shqta). Changes what the shelter is shown; refuses nothing anywhere. */
export async function setShelterStorageAllocation(shelterId: string, gigabytes: number, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setStorage", write(t), { id: requestId, action: "productAdmin.setStorage", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const bytes = Math.round(gigabytes * 1024 ** 3);
    if (!UUID.test(shelterId) || !Number.isFinite(bytes) || bytes <= 0) return { ok: false, error: t.admin.productAdmin.storageBad };
    const { error } = await supabase.rpc("product_admin_set_storage_allocation", { p_shelter: shelterId, p_bytes: bytes });
    if (error) return databaseFailure("productAdmin.setStorage", error, t.common);
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** Whether a shelter's files sit on the platform's storage (0497): which figure its status tile shows, nothing else. */
export async function setShelterPlatformStorage(shelterId: string, on: boolean, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setPlatformStorage", write(t), { id: requestId, action: "productAdmin.setPlatformStorage", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_platform_storage", { p_shelter: shelterId, p_on: on });
    if (error) return databaseFailure("productAdmin.setPlatformStorage", error, t.common);
    revalidatePath("/platform");
    return { ok: true };
  });
}

export async function setShelterReceipts(
  shelterId: string,
  series: string,
  issuerName: string,
  addressLines: string,
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setReceipts", write(t), { id: requestId, action: "productAdmin.setReceipts", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const s = series.trim().toUpperCase();
    const name = issuerName.trim();
    const lines = addressLines.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!/^[A-Z]+$/.test(s) || name === "" || lines.length === 0) return { ok: false, error: e.badReceipts };
    const block = { name, addressLines: lines, registrationLines: [], statementLines: [] };
    const { error } = await supabase.rpc("product_admin_set_shelter_receipts", { p_shelter: shelterId, p_series: s, p_issuers: { TH: block, US: block } });
    if (error) {
      const msg = shelterError(e, error.code, e.receiptSeriesTaken, e.badReceipts, "saving the receipt numbers");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setReceipts", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/*
 * Account holder, archive and primary address (0428, #pacon). Same pattern: the signed-in client, and the functions raise for anyone who is not
 * a product administrator at aal2. Archiving touches only archived_at: nothing is deleted, and both doors (website and staff) close in the
 * resolver, effective within a minute.
 */
export async function setShelterAccountHolder(
  shelterId: string,
  name: string,
  email: string,
  phone: string,
  location: string,
  line: string,
  messenger: string,
  whatsapp: string,
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setAccountHolder", write(t), { id: requestId, action: "productAdmin.setAccountHolder", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    if (name.trim() === "") return { ok: false, error: e.badAccountHolder };
    if (email.trim() !== "" && !cleanEmail(email)) return { ok: false, error: e.badId };
    const { error } = await supabase.rpc("product_admin_set_shelter_account_holder", {
      p_shelter: shelterId,
      p_name: name.trim(),
      p_email: email.trim(),
      p_phone: phone.trim(),
      p_location: location.trim(),
      p_line: line.trim(),
      p_messenger: messenger.trim(),
      p_whatsapp: whatsapp.trim(),
    });
    if (error) {
      const msg = shelterError(e, error.code, e.badAccountHolder, e.badAccountHolder, "saving the account holder");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setAccountHolder", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** Country, tax (name and rate apart; empty name and rate is no tax) and currency (0589). The zone is not a parameter. */
export async function setShelterRegion(
  shelterId: string,
  country: string,
  taxName: string,
  taxRate: string,
  currency: string,
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setRegion", write(t), { id: requestId, action: "productAdmin.setRegion", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const name = taxName.trim();
    const rateText = taxRate.trim();
    const rate = rateText === "" ? null : Number(rateText);
    if (rate !== null && !Number.isFinite(rate)) return { ok: false, error: e.badRegion };
    const { error } = await supabase.rpc("product_admin_set_shelter_region", {
      p_shelter: shelterId,
      p_country: country.trim().toUpperCase(),
      p_tax_name: name === "" ? null : name,
      p_tax_rate: rate,
      p_currency: currency.trim().toUpperCase(),
    });
    if (error) {
      const msg = shelterError(e, error.code, e.badRegion, e.badRegion, "saving the country, tax and currency");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setRegion", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** A shelter's two language lists (0658): which buttons its app and its website draw. */
export async function setShelterLanguages(shelterId: string, app: string[], website: string[], requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setShelterLanguages", write(t), { id: requestId, action: "productAdmin.setShelterLanguages", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const known = (list: string[]) => locales.filter((l) => l === defaultLocale || list.includes(l));
    const { error } = await supabase.rpc("product_admin_set_shelter_languages", { p_shelter: shelterId, p_app: known(app), p_website: known(website) });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, "saving the languages");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setShelterLanguages", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** A country's own settings, entered once; every shelter in it follows (0607). */
export async function setCountrySettings(country: string, taxName: string, taxRate: string, currency: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setCountry", write(t), { id: requestId, action: "productAdmin.setCountry", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const name = taxName.trim();
    const rateText = taxRate.trim();
    const rate = rateText === "" ? null : Number(rateText);
    if (rate !== null && !Number.isFinite(rate)) return { ok: false, error: e.badRegion };
    const { error } = await supabase.rpc("product_admin_set_country", { p_code: country.trim().toUpperCase(), p_tax_name: name === "" ? null : name, p_tax_rate: rate, p_currency: currency.trim().toUpperCase() });
    if (error) {
      const msg = shelterError(e, error.code, e.badRegion, e.badRegion, "saving the country's settings");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setCountry", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** Point a shelter at a country that already has settings (0607). */
export async function setShelterCountry(shelterId: string, country: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setShelterCountry", write(t), { id: requestId, action: "productAdmin.setShelterCountry", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_shelter_country", { p_shelter: shelterId, p_code: country.trim().toUpperCase() });
    if (error) {
      const msg = shelterError(e, error.code, e.badRegion, e.badRegion, "choosing the shelter's country");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setShelterCountry", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

export async function setShelterArchived(shelterId: string, archived: boolean, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setArchived", write(t), { id: requestId, action: "productAdmin.setArchived", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_shelter_archived", { p_shelter: shelterId, p_archived: archived });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, archived ? "closing the shelter" : "reopening the shelter");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setArchived", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Clear a CLOSED shelter's stored Google connection (#sg4lz, product_admin_clear_shelter_google, 0457): deletes our Drive and Calendar
 * credential rows so the app can no longer write to their Google account. Touches nothing in their Google account. The function refuses
 * an open shelter (22023), and the console offers the press only on a closed one.
 */
export async function clearShelterGoogle(shelterId: string, requestId: string | null): Promise<ActionResult<{ cleared: number }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.clearGoogle", write(t), { id: requestId, action: "productAdmin.clearGoogle", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { data, error } = await supabase.rpc("product_admin_clear_shelter_google", { p_shelter: shelterId });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, t.admin.productAdmin.googleStillOpen, "clearing the Google connection");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.clearGoogle", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true, cleared: typeof data === "number" ? data : 0 };
  });
}

/**
 * Set, change or clear (null) a shelter's paid-until date (#pdunt, 0641). A record for CooperJaidee only: nothing reads
 * it to grant, deny, limit or send. The function refuses anyone who is not a product administrator at aal2.
 */
export async function setShelterPaidUntil(shelterId: string, paidUntil: string | null, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setPaidUntil", write(t), { id: requestId, action: "productAdmin.setPaidUntil", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    if (paidUntil !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(paidUntil) || Number.isNaN(Date.parse(`${paidUntil}T00:00:00Z`)))) return { ok: false, error: t.validation.dateFormat };
    const { error } = await supabase.rpc("product_admin_set_shelter_paid_until", { p_shelter: shelterId, p_paid_until: paidUntil });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, "saving the paid-until date");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setPaidUntil", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Mark a shelter as a trial sandpit, move its end date, or stop the trial (#sndpt, 0451). The flag marks the shelter for the trial
 * tooling and the console only; it decides NOTHING about what anyone may do, and stopping a trial deletes nothing.
 * endsOn is a calendar day (YYYY-MM-DD) and is required when trial is true; the database refuses a trial with no end date as well.
 */
export async function setShelterTrial(shelterId: string, trial: boolean, endsOn: string | null, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setTrial", write(t), { id: requestId, action: "productAdmin.setTrial", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    let endsAt: string | null = null;
    if (trial) {
      if (!endsOn || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn) || Number.isNaN(Date.parse(`${endsOn}T23:59:59Z`))) return { ok: false, error: p.trialNoDate };
      endsAt = `${endsOn}T23:59:59Z`;
    }
    const { error } = await supabase.rpc("product_admin_set_shelter_trial", { p_shelter: shelterId, p_trial: trial, p_ends_at: endsAt });
    if (error) {
      const msg = shelterError(e, error.code, p.trialNoDate, e.badHost, trial ? "marking the trial" : "stopping the trial");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setTrial", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Retire a finished sandpit (#sndpt, Lutan 2026-11-30, answer (a)): ONE database call archives it (0428: archived_at only, nothing
 * deleted) and makes a fresh trial shelter holding the same address(es), with its Admin role and defaults. No Cloudflare step: the
 * address is unchanged. The sample is seeded afterwards with scripts/trial-sample.mjs, as for every sandpit.
 */
export async function retireTrialShelter(shelterId: string, requestId: string | null): Promise<ActionResult<{ key: string; id: string }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.retireTrial", write(t), { id: requestId, action: "productAdmin.retireTrial", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { data, error } = await supabase.rpc("product_admin_retire_trial", { p_shelter: shelterId });
    if (error) {
      const msg = shelterError(e, error.code, p.trialNotRetirable, e.badHost, "retiring the sandpit");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.retireTrial", error, t.common);
    }
    const key = await shelterKey(supabase, data as string);
    revalidatePath("/platform");
    return { ok: true, key, id: data as string };
  });
}

/** What the database says about a refused sample wipe, in words (#noscr). TW002 rows that stay point at rows that go, TW003 the count moved, TW004 no export. */
function trialWipeError(
  p: Dictionary["admin"]["productAdmin"],
  e: Dictionary["admin"]["productAdmin"]["errors"],
  error: { code?: string; message?: string },
  what: string,
): string | null {
  if (error.code === "TW002") return p.trialWipeBlocked(error.message ?? "");
  if (error.code === "TW003") return p.trialWipeChanged;
  if (error.code === "TW004") return p.trialWipeNeedsExport;
  if (error.code === "42501") return e.refused(what);
  if (error.code === "22023") return p.trialWipeNotAllowed;
  return null;
}

/**
 * Press one of the sample wipe (#noscr, the keeping wipe of scripts/trial-wipe.mjs): ONE database call runs the whole delete, measures it
 * and rolls it back, so nothing changes. It returns how many rows would go and from which tables. Press two sends that number back.
 */
export async function countTrialSampleWipe(shelterId: string): Promise<ActionResult<{ removed: number; byTable: Record<string, number> }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
  if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
  const { data, error } = await supabase.rpc("product_admin_count_trial_sample_wipe", { p_shelter: shelterId });
  if (error) {
    const msg = trialWipeError(p, e, error, "counting the sample data");
    return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.countTrialSampleWipe", error, t.common);
  }
  const r = data as { removed: number; by_table: Record<string, number> };
  return { ok: true, removed: r.removed, byTable: r.by_table };
}

/**
 * Press two: commits ONLY if exactly `expected` rows go (the number press one showed) and an unused export of this shelter from the
 * last 24 hours is on record (scripts/shelter-export.mjs writes it). Any other count, or no export, and the database changes nothing.
 */
export async function wipeTrialSample(shelterId: string, expected: number, requestId: string | null): Promise<ActionResult<{ removed: number }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.wipeTrialSample", write(t), { id: requestId, action: "productAdmin.wipeTrialSample", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId) || !Number.isInteger(expected) || expected < 0) return { ok: false, error: e.badHost };
    const { data, error } = await supabase.rpc("product_admin_wipe_trial_sample", { p_shelter: shelterId, p_expected: expected });
    if (error) {
      const msg = trialWipeError(p, e, error, "wiping the sample data");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.wipeTrialSample", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true, removed: (data as { removed: number }).removed };
  });
}

/** What the database says about a refused shelter removal, in words (#noscr). RS002 not removable (it names why), RS003 the count moved. */
function shelterRemovalError(
  p: Dictionary["admin"]["productAdmin"],
  e: Dictionary["admin"]["productAdmin"]["errors"],
  error: { code?: string; message?: string },
  what: string,
): string | null {
  if (error.code === "RS002") return p.removeBlocked(error.message ?? "");
  if (error.code === "RS003") return p.removeChanged;
  if (error.code === "42501") return e.refused(what);
  if (error.code === "22023") return p.removeNotAllowed;
  return null;
}

/** Press one of removing a closed shelter (#noscr, scripts/remove-shelter.mjs --clear): rehearses the whole removal and rolls it back, returning the rows per table. */
export async function countShelterRemoval(shelterId: string): Promise<ActionResult<{ removed: number; byTable: Record<string, number> }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
  if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
  const { data, error } = await supabase.rpc("product_admin_count_shelter_removal", { p_shelter: shelterId });
  if (error) {
    const msg = shelterRemovalError(p, e, error, "counting what removing the shelter would delete");
    return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.countShelterRemoval", error, t.common);
  }
  const r = data as { removed: number; by_table: Record<string, number> };
  return { ok: true, removed: r.removed, byTable: r.by_table };
}

/** Press two: removes the shelter ONLY if exactly `expected` rows go (the number press one showed). Anything else and the database changes nothing. */
export async function removeShelter(shelterId: string, expected: number, requestId: string | null): Promise<ActionResult<{ removed: number }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.removeShelter", write(t), { id: requestId, action: "productAdmin.removeShelter", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId) || !Number.isInteger(expected) || expected < 0) return { ok: false, error: e.badHost };
    const { data, error } = await supabase.rpc("product_admin_remove_shelter", { p_shelter: shelterId, p_expected: expected });
    if (error) {
      const msg = shelterRemovalError(p, e, error, "removing the shelter");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.removeShelter", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true, removed: (data as { removed: number }).removed };
  });
}

export type ExportRequestRow = {
  id: string; requested_at: string; plain: boolean; status: string; finished_at: string | null; file_path: string | null; rows_exported: number | null;
  error: string | null; files: string[]; expires_at: string | null; purged_at: string | null; has_link: boolean; link_used: string[];
};

/**
 * Ask for a shelter's own export (#noscr, 0495). The Pi job makes the plain files LATER and puts them in private storage; this
 * press only writes the request. A product administrator at the second step, asked of the database function itself.
 */
export async function requestShelterExport(shelterId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.requestShelterExport", write(t), { id: requestId, action: "productAdmin.requestShelterExport", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_request_shelter_export", { p_shelter: shelterId, p_readable: true });
    if (error) {
      if (error.code === "XR001") return { ok: false, error: p.exportAlready };
      const msg = shelterError(e, error.code, p.exportAlready, e.badHost, "asking for the export");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.requestShelterExport", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/** The latest few export requests of one shelter, for the console to show beside the press. */
export async function listShelterExportRequests(shelterId: string): Promise<ActionResult<{ rows: ExportRequestRow[] }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
  if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
  const { data, error } = await supabase.rpc("product_admin_shelter_exports", { p_shelter: shelterId });
  if (error) return databaseFailure("productAdmin.listShelterExportRequests", error, t.common);
  return { ok: true, rows: (data ?? []) as ExportRequestRow[] };
}

/**
 * Make the single-use link a product administrator sends to the shelter (0495). Only the token's hash is stored, so the link is
 * shown once; making another replaces it and starts it unused. The database refuses anyone else.
 */
export async function makeShelterExportLink(exportId: string): Promise<ActionResult<{ url: string }>> {
  const { t } = await getT();
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  if (!(await isProductAdmin())) return { ok: false, error: p.errors.notProductAdmin };
  if (!(await hasTwoStep())) return { ok: false, error: p.errors.needsTwoStep };
  if (!UUID.test(exportId)) return { ok: false, error: p.errors.badHost };
  const token = randomBytes(32).toString("base64url");
  const { error } = await supabase.rpc("product_admin_set_shelter_export_link", { p_request: exportId, p_token_hash: hashLinkToken(token) });
  if (error) {
    if (error.code === "XR002") return { ok: false, error: p.exportNoFile };
    return databaseFailure("productAdmin.makeShelterExportLink", error, t.common);
  }
  // Relative when no platform address is set (next dev): the panel puts the address it is on in front.
  const path = `/platform/export/${token}`;
  return { ok: true, url: platformUrl(path) ?? path };
}

/**
 * Convert a trial into a live shelter AND replace it in the pool in the same sitting (#sndpt, answer (c)). The database makes the
 * replacement and its trial-<n> address marked to attach; here the address is attached at Cloudflare at once when
 * CLOUDFLARE_WORKERS_DOMAIN_TOKEN is set. Without the token the conversion still stands and the next deploy attaches the address.
 */
export async function convertTrialShelter(
  shelterId: string,
  newKey: string,
  requestId: string | null,
): Promise<ActionResult<{ key: string; host: string | null; attached: boolean; attachNote: string | null }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.convertTrial", write(t), { id: requestId, action: "productAdmin.convertTrial", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { data, error } = await supabase.rpc("product_admin_convert_trial", { p_shelter: shelterId, p_new_key: newKey.trim() || null });
    if (error) {
      const msg = shelterError(e, error.code, p.keyTaken, p.keyBad, "converting the trial");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.convertTrial", error, t.common);
    }
    const newId = data as string;
    const { data: rows } = await supabase.rpc("product_admin_shelters");
    const row = ((rows ?? []) as { id: string; key: string; hosts: string[] | null }[]).find((s) => s.id === newId);
    const host = row?.hosts?.[0] ?? null;
    let attached = false;
    let attachNote: string | null = null;
    if (host) {
      const live = await attachDomain(host);
      if (live.ok) attached = true;
      else attachNote = live.kind === "noToken" ? p.trialAttachNoToken : cloudflareFailure(e, live, host);
    }
    revalidatePath("/platform");
    return { ok: true, key: row?.key ?? "", host, attached, attachNote };
  });
}

/**
 * ONE press makes a whole trial shelter (#sndbt, Lutan 2026-12-02): the next trial-<n> key (trial_make_sandpit counts archived
 * shelters, so a number is never reused), its Admin role, the default set, the SAMPLE set (the one definition in
 * scripts/lib/trial-sample-content.mjs, passed to the database) and a trial-<n>.<domain> address, in ONE database transaction.
 * Then the address is attached at Cloudflare when CLOUDFLARE_WORKERS_DOMAIN_TOKEN is set; without it the flag stands and the next
 * deploy attaches it. It takes no input: nothing for a person to mistype.
 */
export async function makeTrialShelter(
  requestId: string | null,
): Promise<ActionResult<{ id: string; key: string; host: string | null; attached: boolean; attachNote: string | null }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const p = t.admin.productAdmin;
  const supabase = await createClient();
  return runWriteAction("productAdmin.makeTrial", write(t), { id: requestId, action: "productAdmin.makeTrial", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    const { data, error } = await supabase.rpc("product_admin_make_trial", {
      p_content: sampleContent(),
      p_skip: [...KEEP_TABLES, ...NEVER_WIPED],
    });
    if (error) {
      const msg = shelterError(e, error.code, p.trialNotRetirable, e.badHost, "making the trial shelter");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.makeTrial", error, t.common);
    }
    const id = data as string;
    const { data: rows } = await supabase.rpc("product_admin_shelters");
    const row = ((rows ?? []) as { id: string; key: string; hosts: string[] | null }[]).find((x) => x.id === id);
    const host = row?.hosts?.[0] ?? null;
    let attached = false;
    let attachNote: string | null = null;
    if (host) {
      const live = await attachDomain(host);
      if (live.ok) attached = true;
      else attachNote = live.kind === "noToken" ? p.trialAttachNoToken : cloudflareFailure(e, live, host);
    }
    revalidatePath("/platform");
    return { ok: true, id, key: row?.key ?? "", host, attached, attachNote };
  });
}

async function shelterKey(supabase: Awaited<ReturnType<typeof createClient>>, id: string): Promise<string> {
  const { data } = await supabase.rpc("product_admin_shelters");
  return ((data ?? []) as { id: string; key: string }[]).find((s) => s.id === id)?.key ?? "";
}

export async function setShelterPrimaryHost(shelterId: string, host: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setPrimaryHost", write(t), { id: requestId, action: "productAdmin.setPrimaryHost", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(shelterId)) return { ok: false, error: e.badHost };
    const { error } = await supabase.rpc("product_admin_set_primary_host", { p_shelter: shelterId, p_host: host.trim() });
    if (error) {
      const msg = shelterError(e, error.code, e.badHost, e.badHost, "choosing the website");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setPrimaryHost", error, t.common);
    }
    revalidatePath("/platform");
    return { ok: true };
  });
}

/*
 * The enquiry queue (#shsup, last half; 0427 table, 0428 carry). Same pattern: signed-in client, product administrator plus aal2.
 * The status change is a plain update the table's own policies gate (is_product_admin() and a restrictive aal2); a refused update
 * changes ZERO rows rather than raising, so the affected row is read back and none means refused. Only an open enquiry (new or
 * contacted) can move, which is the same rule product_admin_carry_enquiry applies for declined.
 */
export async function setEnquiryStatus(
  enquiryId: string,
  status: "contacted" | "declined",
  note: string,
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const q = t.admin.productAdmin.enquiries;
  const supabase = await createClient();
  return runWriteAction("productAdmin.setEnquiryStatus", write(t), { id: requestId, action: "productAdmin.setEnquiryStatus", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(enquiryId)) return { ok: false, error: q.carryNoEnquiry };
    const trimmed = note.trim().slice(0, 2000);
    const { data, error } = await supabase
      .from("shelter_enquiries")
      .update({ status, status_note: trimmed === "" ? null : trimmed, status_at: new Date().toISOString() })
      .eq("id", enquiryId)
      .in("status", ["new", "contacted"])
      .select("id");
    if (error) {
      const msg = shelterError(e, error.code, q.refusedStatus, q.refusedStatus, "changing the enquiry");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.setEnquiryStatus", error, t.common);
    }
    if (!data || data.length === 0) return { ok: false, error: q.refusedStatus };
    revalidatePath("/platform");
    return { ok: true };
  });
}

/**
 * Create a shelter from an enquiry: product_admin_create_shelter, then product_admin_carry_enquiry on the id it returned, so the
 * contact arrives without being retyped. The two are separate calls (no transaction by design). If the second fails the shelter exists
 * and the enquiry is still 'new'; the answer says exactly that. The carried values are READ BACK from the shelter, not assumed.
 */
export async function createShelterFromEnquiry(
  enquiryId: string,
  key: string,
  name: string,
  requestId: string | null,
): Promise<ActionResult<{ created: string; carried: { name: string; email: string; phone: string; location: string } }>> {
  const { t } = await getT();
  const e = t.admin.productAdmin.errors;
  const q = t.admin.productAdmin.enquiries;
  const supabase = await createClient();
  return runWriteAction("productAdmin.createFromEnquiry", write(t), { id: requestId, action: "productAdmin.createFromEnquiry", db: supabase }, async () => {
    if (!(await isProductAdmin())) return { ok: false, error: e.notProductAdmin };
    if (!(await hasTwoStep())) return { ok: false, error: e.needsTwoStep };
    if (!UUID.test(enquiryId)) return { ok: false, error: q.carryNoEnquiry };
    const created = await supabase.rpc("product_admin_create_shelter", { p_key: key.trim(), p_name: name.trim() });
    if (created.error) {
      if (created.error.code === "SH001") return { ok: false, error: e.hostHeld(created.error.message) };
      const msg = shelterError(e, created.error.code, e.shelterExists, e.badShelter, "creating the shelter");
      return msg ? { ok: false, error: msg } : databaseFailure("productAdmin.createFromEnquiry", created.error, t.common);
    }
    const shelterId = created.data as string;
    const carry = await supabase.rpc("product_admin_carry_enquiry", { p_shelter: shelterId, p_enquiry: enquiryId });
    if (carry.error) {
      const why =
        carry.error.code === "42501"
          ? e.refused("carrying the contact over")
          : /declined/.test(carry.error.message ?? "")
            ? q.carryDeclined
            : /another shelter/.test(carry.error.message ?? "")
              ? q.carryTaken
              : /different enquiry/.test(carry.error.message ?? "")
                ? q.carryOther
                : /no such enquiry/.test(carry.error.message ?? "")
                  ? q.carryNoEnquiry
                  : t.common.notAccepted;
      revalidatePath("/platform");
      return { ok: false, error: q.carryFailed(name.trim(), why) };
    }
    const notAttached = await attachNewAddress(supabase, shelterId, t);
    if (notAttached) console.error(`createFromEnquiry: new address not attached: ${notAttached}`);
    const read = await supabase.rpc("product_admin_shelters");
    const row = ((read.data ?? []) as { id: string; account_holder_name: string | null; account_holder_email: string | null; account_holder_phone: string | null; account_holder_location: string | null }[]).find((x) => x.id === shelterId);
    revalidatePath("/platform");
    return {
      ok: true,
      created: name.trim(),
      carried: { name: row?.account_holder_name ?? "", email: row?.account_holder_email ?? "", phone: row?.account_holder_phone ?? "", location: row?.account_holder_location ?? "" },
    };
  });
}
