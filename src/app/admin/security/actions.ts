"use server";

// PI FAILOVER (D), 2026-11-01: every write here goes through runWriteAction() (docs/decisions/2026-11-01-redacted-write-result.md).
// createUser and issueTemporaryPassword return a temporary password, which write_requests.result would keep for seven
// days, so those two pass storedAs: the person who pressed gets the password, the database keeps a plain-words refusal.

import { refresh, revalidatePath } from "next/cache";
import type { AuthError } from "@supabase/supabase-js";
import {
  runWriteAction,
  unexpectedFailure,
  type WriteMessages,
  type ActionRefusal,
  type ActionResult,
} from "@/lib/action-result";
import { writeRequestIdFrom } from "@/lib/write-requests";
import { hasAdminRole } from "@/lib/auth/require-admin";
import {
  APPROVED_FACTOR,
  appMetadataAfterGrant,
  hasTwoStep,
  isVerifiedTotp,
  newLoginSetupWindow,
  openSetupMetadata,
  trustedTotpFactors,
} from "@/lib/auth/two-step";
import { MUST_CHANGE_PASSWORD } from "@/lib/auth/password-change";
import { normaliseName, withName } from "@/lib/auth/user-name";
import { generateTemporaryPassword } from "@/lib/auth/temp-password";
import { forgetWaitingAccessRequests } from "@/lib/status/access-requests";
import { listAllUsers } from "@/lib/auth/access-requests";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { createClient } from "@/lib/supabase/server";
import { todayIso } from "@/lib/format";
import { isIsoDate } from "@/lib/placements/dates";
import { getT } from "@/lib/i18n/get-t";
import { roleOptionLabel } from "./role-options";

/*
 * Every action here returns an ActionResult rather than throwing: a throw
 * from a server action reaches the browser as "Minified React error #441"
 * in production, which is what the Security page showed for a refused
 * delete (src/lib/action-result.ts). Known refusals get their own words;
 * anything else is logged with a reference and reported as such.
 */

/**
 * A server action called from a button doesn't refresh the client router
 * on its own (a <form action> does); refresh() re-renders the page the
 * admin is on so the row shows the change at once.
 */
function revalidateSecurity() {
  // Approving, creating or deleting a login changes who is waiting; the
  // status card and the admins' My tasks row shouldn't lag a minute behind.
  forgetWaitingAccessRequests();
  revalidatePath("/admin/security");
  refresh();
}

/**
 * Giving someone the admin role is an admin vouching for them, so it opens
 * their first authenticator set-up (src/lib/auth/two-step.ts): they can
 * enrol on their next visit to Security, and nobody holding only a password
 * can before then. Best effort — the role is already granted, and Allow
 * set-up does the same later.
 *
 * Whether the role opens a window is grantSetupWindow()'s answer (roles.is_admin, never a key), the same rule
 * createUser uses. A login that already has a trusted authenticator gets none (#grwin, 2026-12-14). The window is
 * merged into the login's existing app_metadata, so nothing else there moves and an approved factor is never
 * cleared: resetTwoStep and Allow set-up are the only things that clear one.
 */
async function openSetupForNewAdmin(userId: string, role: GivableRole): Promise<boolean> {
  // Asked with enrolled=false first only to skip the reads for a role that opens nothing; the real answer is below.
  if (appMetadataAfterGrant({}, role, false) === null) return false;
  // Only a login of the acting shelter (role.shelterId is the acting shelter's): never open set-up on another shelter's login.
  if (!(await userInActingShelter(userId))) return false;
  const admin = createAdminClient();
  const { data, error: readError } = await admin.auth.admin.getUserById(userId);
  if (readError || !data.user) {
    console.error("[security.openSetupForNewAdmin]", readError ?? "no login");
    return false;
  }
  const next = appMetadataAfterGrant(data.user.app_metadata, role, trustedTotpFactors(data.user).length > 0);
  if (next === null) return false;
  const { error } = await admin.auth.admin.updateUserById(userId, { app_metadata: next });
  if (error) console.error("[security.openSetupForNewAdmin]", error);
  return !error;
}

type T = Awaited<ReturnType<typeof getT>>["t"];

/** The words runWriteAction() needs. */
const write = (t: T): WriteMessages => ({
  somethingWentWrong: t.common.somethingWentWrong,
  saveUnknown: t.common.saveUnknown,
  reloadToSave: t.common.reloadToSave,
});

/** The claim: this login's own client, so the claim, the write and the finish run as the same signed-in admin. */
async function claim(action: string, id: string | null) {
  return { id, action, db: await createClient() };
}

const refuse = (error: string): ActionRefusal => ({ ok: false, error });

/**
 * Admin only, and only from a session that has passed the authenticator-app
 * step (src/lib/auth/two-step.ts). Every action here writes with the
 * service role, which bypasses RLS, so 0100's aal2 policies on user_roles
 * never see these writes — this check is the enforcement, not the page's
 * redirect: an action can be called without the page ever rendering.
 */
async function refuseUnlessAdmin(t: T): Promise<ActionRefusal | null> {
  if (!(await hasAdminRole())) return refuse(t.admin.security.errors.adminAccessRequired);
  if (!(await hasTwoStep())) return refuse(t.admin.security.errors.twoStepRequired);
  return null;
}

/**
 * Whether a login may be acted on from this shelter: it holds a role here, or holds none anywhere (a new access
 * request, which belongs to no shelter yet). A login whose roles are all in another shelter is refused as not found.
 * The service role sees every shelter, so this is the filter (an explicit shelter_id), not RLS.
 */
async function userInActingShelter(userId: string): Promise<boolean> {
  const shelterId = await actingShelterId();
  if (!shelterId) return false;
  const { data, error } = await createAdminClient().from("user_roles").select("shelter_id").eq("user_id", userId);
  if (error) return false;
  // CR-02 (#crmst t3): no role anywhere is no shelter; a request to join is read by the join-request actions.
  return (data ?? []).some((r) => r.shelter_id === shelterId);
}

/**
 * Whether this login also holds a role at ANY other shelter (#rqoth t7). Delete, a new password and a two-step reset act on the
 * sign-in itself, which every shelter shares, so one shelter's admin must not use them on it. It may still remove the role
 * it gave. Not keyed on a role name: any row at a shelter other than the acting one counts. An unreadable answer counts as shared.
 */
async function loginSharedWithOtherShelter(userId: string): Promise<boolean> {
  const shelterId = await actingShelterId();
  if (!shelterId) return true;
  const { data, error } = await createAdminClient().from("user_roles").select("shelter_id").eq("user_id", userId).neq("shelter_id", shelterId).limit(1);
  if (error) return true;
  return (data ?? []).length > 0;
}

async function isCurrentUser(userId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id === userId;
}

/** GoTrue's answer for a login that has already gone. */
function isUserNotFound(error: AuthError) {
  return error.code === "user_not_found" || error.status === 404;
}

/** temporaryPassword is null when the address already had a login (#acreq t3): that person signs in as before. */
export type CreateUserState =
  | ActionResult<{ success: string; temporaryPassword: string | null; email: string }>
  | undefined;

type GivableRole = { id: string; key: string; name: string; nameTh: string | null; shelterId: string; isAdmin: boolean };

/**
 * The role a picker named, if a login may be given it: a live row of `roles`. Read from the
 * database, not a list in the code (this replaced VALID_ROLES), so a configured role (2IC, Head of Medical,
 * Head of Maintenance) can be given the day it exists. Public viewer stays givable although it does not open
 * the app (0085). A role that was deleted is simply not found.
 */
async function givableRole(key: string | null): Promise<GivableRole | null> {
  const shelterId = await actingShelterId();
  if (!key || !shelterId) return null;
  const { data } = await createAdminClient()
    .from("roles")
    .select("id, key, name, labels, is_admin")
    .eq("shelter_id", shelterId)
    .eq("key", key)
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id as string,
    key: data.key as string,
    name: data.name as string,
    nameTh: (data.labels as Record<string, Record<string, string>> | null)?.name?.th ?? null,
    shelterId,
    // Admin is the flag, never the key: a shelter may name its Admin role anything (0277).
    isAdmin: data.is_admin === true,
  };
}

/**
 * The user_roles columns for a role: role_id, which is the whole of it since perm-drop-enum (0181) removed the enum
 * column this once also wrote. docs/decisions/2026-10-11-security-role-picker.md.
 */
const roleColumns = (role: GivableRole) => ({ role_id: role.id, shelter_id: role.shelterId });

/**
 * Sets a login's MAIN role: changes the login's one is_main row IN THE ROLE'S SHELTER, or adds it for a login that has none there (0443: one main role per shelter). user_roles is one row per
 * (login, role) since 0196, so an upsert on the login would add a second role instead of replacing the first.
 */
async function setMainRole(admin: ReturnType<typeof createAdminClient>, userId: string, role: GivableRole) {
  const { data, error } = await admin
    .from("user_roles")
    .update(roleColumns(role))
    .eq("user_id", userId)
    .eq("shelter_id", role.shelterId)
    .eq("is_main", true)
    .select("user_id");
  if (error) return error;
  if (data && data.length > 0) return null;
  const { error: insertError } = await admin
    .from("user_roles")
    .insert({ user_id: userId, is_main: true, ...roleColumns(role) });
  return insertError;
}

/**
 * Creates a login with a generated temporary password and the
 * must-change flag set (src/lib/auth/password-change.ts). The password is
 * returned once, for the admin to pass on; it is never stored in clear or
 * shown again — issuing a new one is the only recovery. A Google-only
 * user simply never uses it.
 */
export async function createUser(
  _state: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const { t, locale } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.createUser", write(t), await claim("security.createUser", writeRequestIdFrom(formData)), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;

    const email = (formData.get("email") as string | null)?.trim();
    const name = normaliseName(formData.get("name"));

    if (!email) return refuse(e.emailRequired);
    const role = await givableRole(formData.get("role") as string | null);
    if (!role) return refuse(e.selectValidRole);

    const temporaryPassword = generateTemporaryPassword();
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      ...(name ? { user_metadata: { full_name: name } } : {}),
      app_metadata: {
        [MUST_CHANGE_PASSWORD]: true,
        ...newLoginSetupWindow(role),
      },
    });

    if (error) {
      if (error.code === "email_exists") return attachExistingLogin(admin, email, role, t, locale);
      if (error.code === "email_address_invalid" || error.code === "validation_failed") {
        return refuse(e.emailInvalid);
      }
      return unexpectedFailure("security.createUser", error, t.common.somethingWentWrong);
    }

    const { error: roleError } = await admin
      .from("user_roles")
      .insert({ user_id: data.user.id, ...roleColumns(role) });

    if (roleError) {
      // Don't leave an orphaned login with no role if this half fails.
      await admin.auth.admin.deleteUser(data.user.id);
      return unexpectedFailure("security.createUser", roleError, t.common.somethingWentWrong);
    }

    revalidatePath("/admin/security");
    return {
      ok: true,
      success: t.admin.security.createdUser(email, roleOptionLabel(t, locale, role)) + (role.isAdmin ? ` ${t.admin.security.twoStepNext}` : ""),
      temporaryPassword,
      email,
    };
  }, { storedAs: () => refuse(e.secretShownOnce) });
}

/**
 * Add person, for an address that already has a login (#acreq t3, docs/decisions/2026-12-13-add-person-existing-login.md): give that
 * login a main role in THIS shelter instead of refusing. A person may hold access at several shelters, each with its own role (0443).
 * No confirmation step (Lutan, 2026-12-13), and nothing about any other shelter is read out: not a count, not a name. The login's
 * password, name and authenticator are left as they are; it signs in as before. A login that already has a row HERE (live or
 * archived) is refused, because it is already in this shelter's list, where its role is changed or it is restored. Only a new
 * row is ever inserted, so 0423's keep-an-admin guard (which fires on update or delete) has nothing to protect here.
 */
async function attachExistingLogin(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
  role: GivableRole,
  t: T,
  locale: Awaited<ReturnType<typeof getT>>["locale"],
): Promise<NonNullable<CreateUserState>> {
  const e = t.admin.security.errors;
  const all = await listAllUsers(admin);
  if (all.error) return unexpectedFailure("security.createUser", all.error, t.common.somethingWentWrong);
  const wanted = email.toLowerCase();
  const login = all.users.find((u) => u.email?.toLowerCase() === wanted);
  // GoTrue said the address exists; if the list disagrees, say so rather than guess.
  if (!login) return unexpectedFailure("security.createUser", "email_exists but no login found by address", t.common.somethingWentWrong);

  const { data: here, error: readError } = await admin
    .from("user_roles")
    .select("user_id")
    .eq("user_id", login.id)
    .eq("shelter_id", role.shelterId)
    .limit(1);
  if (readError) return unexpectedFailure("security.createUser", readError, t.common.somethingWentWrong);
  if ((here ?? []).length > 0) return refuse(e.alreadyHere);

  const { data: { user: grantor } } = await (await createClient()).auth.getUser();
  const { error } = await admin
    .from("user_roles")
    .insert({ user_id: login.id, is_main: true, granted_by: grantor?.id ?? null, ...roleColumns(role) });
  if (error) {
    // Two presses at once: the other one added the row.
    if (error.code === "23505") return refuse(e.alreadyHere);
    return unexpectedFailure("security.createUser", error, t.common.somethingWentWrong);
  }
  // The same as approving a request for this login: an Admin role opens the first authenticator set-up.
  const opened = await openSetupForNewAdmin(login.id, role);
  revalidateSecurity();
  const success = t.admin.security.attachedExisting(email, roleOptionLabel(t, locale, role)) + (opened ? ` ${t.admin.security.twoStepNext}` : "");
  return { ok: true, success, temporaryPassword: null, email };
}

/**
 * Sets (or clears) a login's name: the Name field in the users table. It
 * is `user_metadata.full_name`, which `app_users.display_name` reads, so
 * the pickers and Recent changes show it with no other change. Merged into
 * the existing user_metadata (the admin API replaces it wholesale), and an
 * empty name clears it so the email shows again. A Google sign-in refreshes
 * the name from the Google profile, so for a Google login the next sign-in
 * may put Google's back; this is for password logins and test accounts.
 */
export async function setUserName(userId: string, rawName: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.setUserName", write(t), await claim("security.setUserName", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);

    const admin = createAdminClient();
    const { data, error: lookupError } = await admin.auth.admin.getUserById(userId);
    if (lookupError || !data.user) {
      if (!lookupError || isUserNotFound(lookupError)) return refuse(t.admin.security.errors.userNotFound);
      return unexpectedFailure("security.setUserName", lookupError, t.common.somethingWentWrong);
    }
    const { error } = await admin.auth.admin.updateUserById(userId, {
      user_metadata: withName(data.user.user_metadata, normaliseName(rawName)),
    });
    if (error) return unexpectedFailure("security.setUserName", error, t.common.somethingWentWrong);
    revalidatePath("/", "layout");
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Grants a role to an account that has none — the "approve" on the access
 * request queue. Same write as changing a role; kept separate so the
 * queue reads as what it is. The person signs in again and gets through.
 */
export async function approveAccessRequest(userId: string, roleKey: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.approveAccessRequest", write(t), await claim("security.approveAccessRequest", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    const role = await givableRole(roleKey);
    if (!role) return refuse(t.admin.security.errors.invalidRole);

    const admin = createAdminClient();
    const error = await setMainRole(admin, userId, role);
    if (error) {
      return unexpectedFailure("security.approveAccessRequest", error, t.common.somethingWentWrong);
    }
    await openSetupForNewAdmin(userId, role);
    revalidateSecurity();
    return { ok: true };
  });
}

export async function updateUserRole(userId: string, roleKey: string, requestId: string | null): Promise<ActionResult<{ twoStepOpened: boolean }>> {
  const { t } = await getT();
  return runWriteAction("security.updateUserRole", write(t), await claim("security.updateUserRole", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    const role = await givableRole(roleKey);
    if (!role) return refuse(t.admin.security.errors.invalidRole);
    if (await isCurrentUser(userId)) return refuse(t.admin.security.errors.cantChangeOwnRole);

    const admin = createAdminClient();
    const error = await setMainRole(admin, userId, role);
    if (error) {
      return unexpectedFailure("security.updateUserRole", error, t.common.somethingWentWrong);
    }
    const twoStepOpened = await openSetupForNewAdmin(userId, role);
    revalidateSecurity();
    return { ok: true, twoStepOpened };
  });
}

/** A cover's last day, as the date input gives it: a real calendar day, today or later. Empty means no end. */
function parseCoverEnd(raw: string | null): { ok: true; date: string | null } | { ok: false } {
  const value = (raw ?? "").trim();
  if (value === "") return { ok: true, date: null };
  if (!isIsoDate(value)) return { ok: false };
  // The shelter's today, not UTC's: a cover that ends today is still good today (role_row_live, 0196).
  if (value < todayIso()) return { ok: false };
  return { ok: true, date: value };
}

/**
 * Gives a login a second role for a while: a row in user_roles with is_main = false and an optional last day
 * (0196, docs/decisions/2026-10-14-multi-role-logins.md). Its rights are then the union of both roles, worked out
 * by the database; nothing here widens anything. Admin and the public viewer are refused here for a clear message
 * and by a trigger regardless. Audited like any role change (audit_user_roles); granted_by records who.
 */
export async function addExtraRole(userId: string, roleKey: string, endsOn: string | null, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.addExtraRole", write(t), await claim("security.addExtraRole", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    const role = await givableRole(roleKey);
    if (!role) return refuse(t.admin.security.errors.invalidRole);
    if (role.isAdmin || role.key === "public_viewer") return refuse(t.admin.security.errors.extraRoleNotAdmin);
    if (await isCurrentUser(userId)) return refuse(t.admin.security.errors.cantChangeOwnRole);
    const end = parseCoverEnd(endsOn);
    if (!end.ok) return refuse(t.admin.security.errors.coverEndInvalid);

    const admin = createAdminClient();
    const { data: rows, error: readError } = await admin
      .from("user_roles")
      .select("role_id, is_main, archived_at")
      .eq("user_id", userId)
      .eq("shelter_id", role.shelterId);
    if (readError) return unexpectedFailure("security.addExtraRole", readError, t.common.somethingWentWrong);
    const main = (rows ?? []).find((r) => r.is_main);
    if (!main || main.archived_at) return refuse(t.admin.security.errors.extraRoleNeedsMain);
    if ((rows ?? []).some((r) => r.role_id === role.id && !r.archived_at)) return refuse(t.admin.security.errors.alreadyHoldsRole);

    const supabase = await createClient();
    const { data: { user: grantor } } = await supabase.auth.getUser();
    // upsert on (user_id, role_id): a role removed earlier is a deleted row, so this is normally a plain insert.
    const { error } = await admin.from("user_roles").upsert(
      { user_id: userId, role_id: role.id, shelter_id: role.shelterId, is_main: false, starts_on: null, ends_on: end.date, granted_by: grantor?.id ?? null, archived_at: null },
      { onConflict: "user_id,role_id" },
    );
    if (error) return unexpectedFailure("security.addExtraRole", error, t.common.somethingWentWrong);
    revalidateSecurity();
    return { ok: true };
  });
}

/** Ends a cover now: deletes the additional row (the audit log keeps it). The main role is never removed here. */
export async function removeExtraRole(userId: string, roleKey: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.removeExtraRole", write(t), await claim("security.removeExtraRole", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    const role = await givableRole(roleKey).then((r) => r ?? null);
    const admin = createAdminClient();
    // A role retired since it was given can still be taken off, so look the id up without the live filter, but in THIS shelter only
    // (#rmxrl): roles are per shelter, so two shelters may hold the same key. No acting shelter is a refusal, never an unscoped query.
    const shelterId = await actingShelterId();
    if (!shelterId) return refuse(t.admin.security.errors.invalidRole);
    const { data: found } = await admin.from("roles").select("id").eq("shelter_id", shelterId).eq("key", roleKey).maybeSingle();
    const roleId = role?.id ?? (found?.id as string | undefined);
    if (!roleId) return refuse(t.admin.security.errors.invalidRole);
    const { data, error } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role_id", roleId)
      .eq("is_main", false)
      .select("user_id");
    if (error) return unexpectedFailure("security.removeExtraRole", error, t.common.somethingWentWrong);
    if (!data || data.length === 0) return refuse(t.admin.security.errors.noSuchExtraRole);
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * A doctor login's clinics are the clinics of the doctor it is linked to
 * (doctors.user_id, 0125) — one source of truth, set here by an admin
 * and edited on the clinic page. Most doctors never get a login; this is
 * only for the ones who do. Unlinking or archiving the login leaves the
 * doctor and their visits untouched.
 */
async function loadDoctorLogin(userId: string, t: T) {
  // The login must belong to the acting shelter before it is linked to one of its doctors.
  if (!(await userInActingShelter(userId))) return { denied: refuse(t.admin.security.errors.userNotFound) };
  // CR-42: the acting shelter rides on the client (so a default shelter_id is stamped) and on every filter below.
  const shelterId = await actingShelterId();
  if (!shelterId) return { denied: refuse(t.admin.security.errors.userNotFound) };
  const admin = createAdminClient({ shelterId });
  // Any login may be linked to a doctor: what a role is called, or whether a shelter has a doctor role at all,
  // is the shelter's to choose (CLAUDE.md, no fallback to a role by name). The login only has to exist.
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data?.user) {
    return { denied: unexpectedFailure("security.loadDoctorLogin", error, t.common.somethingWentWrong) };
  }
  return { denied: null, admin, shelterId };
}

export async function linkDoctor(userId: string, doctorId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.linkDoctor", write(t), await claim("security.linkDoctor", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;

    const login = await loadDoctorLogin(userId, t);
    if (login.denied) return login.denied;
    const { admin, shelterId } = login;

    const { data: doctor, error: lookupError } = await admin
      .from("doctors")
      .select("id, user_id")
      .eq("id", doctorId)
      .eq("shelter_id", shelterId)
      .maybeSingle<{ id: string; user_id: string | null }>();
    if (lookupError) {
      return unexpectedFailure("security.linkDoctor", lookupError, t.common.somethingWentWrong);
    }
    if (!doctor) return refuse(e.doctorNotFound);
    if (doctor.user_id && doctor.user_id !== userId) return refuse(e.doctorAlreadyLinked);

    // One login is one doctor: clear any other doctor this login had.
    const { error: clearError } = await admin
      .from("doctors")
      .update({ user_id: null })
      .eq("user_id", userId)
      .eq("shelter_id", shelterId)
      .neq("id", doctorId);
    if (clearError) return unexpectedFailure("security.linkDoctor", clearError, t.common.somethingWentWrong);

    const { error } = await admin.from("doctors").update({ user_id: userId }).eq("id", doctorId).eq("shelter_id", shelterId);
    if (error) return unexpectedFailure("security.linkDoctor", error, t.common.somethingWentWrong);

    revalidateSecurity();
    revalidatePath("/management/clinics", "layout");
    return { ok: true };
  });
}

/**
 * Makes a new doctor entry for a login — the "create one from the user's
 * name" path — at the clinics ticked. The doctor is the person; the login
 * is linked to them. More clinics are added later on the clinic page.
 */
export async function createDoctorForLogin(
  userId: string,
  rawName: string,
  clinicIds: string[],
  requestId: string | null,
): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.createDoctorForLogin", write(t), await claim("security.createDoctorForLogin", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;

    const name = rawName.trim().replace(/\s+/g, " ");
    if (!name) return refuse(e.doctorNameRequired);

    const login = await loadDoctorLogin(userId, t);
    if (login.denied) return login.denied;
    const { admin, shelterId } = login;

    const clinics = [...new Set(clinicIds)];
    if (clinics.length === 0) return refuse(e.pickAClinic);
    const { data: found, error: clinicError } = await admin.from("suppliers").select("id").eq("is_vet", true).eq("shelter_id", shelterId).in("id", clinics);
    if (clinicError) return unexpectedFailure("security.createDoctorForLogin", clinicError, t.common.somethingWentWrong);
    if ((found ?? []).length !== clinics.length) return refuse(e.clinicNotFound);

    // One login is one doctor.
    const { data: existing } = await admin
      .from("doctors")
      .select("id")
      .eq("user_id", userId)
      .eq("shelter_id", shelterId)
      .maybeSingle<{ id: string }>();
    if (existing) return refuse(e.alreadyLinked);

    // A doctor has no clinic of its own (0172): the person first, then a link to each clinic.
    const { data: created, error } = await admin
      .from("doctors")
      .insert({ name, user_id: userId, shelter_id: shelterId })
      .select("id")
      .maybeSingle<{ id: string }>();
    if (error || !created) {
      if (error?.code === "23505") return refuse(e.doctorNameTaken(name));
      return unexpectedFailure("security.createDoctorForLogin", error, t.common.somethingWentWrong);
    }

    const { error: linkError } = await admin
      .from("doctor_clinics")
      .upsert(
        clinics.map((clinic_id) => ({ clinic_id, doctor_id: created.id, active: true })),
        { onConflict: "clinic_id,doctor_id" },
      );
    if (linkError) {
      // A name already taken at one of the clinics: nothing half-made.
      await admin.from("doctors").delete().eq("id", created.id).eq("shelter_id", shelterId);
      if (linkError.code === "23505") return refuse(e.doctorNameTaken(name));
      return unexpectedFailure("security.createDoctorForLogin", linkError, t.common.somethingWentWrong);
    }

    revalidateSecurity();
    revalidatePath("/management/clinics", "layout");
    return { ok: true };
  });
}

/** Unlinks the login; the doctor and every visit stay as they are. */
export async function unlinkDoctor(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.unlinkDoctor", write(t), await claim("security.unlinkDoctor", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);

    const shelterId = await actingShelterId();
    if (!shelterId) return refuse(t.admin.security.errors.userNotFound);
    const admin = createAdminClient({ shelterId });
    const { error } = await admin.from("doctors").update({ user_id: null }).eq("user_id", userId).eq("shelter_id", shelterId);
    if (error) return unexpectedFailure("security.unlinkDoctor", error, t.common.somethingWentWrong);
    revalidateSecurity();
    revalidatePath("/management/clinics", "layout");
    return { ok: true };
  });
}

/**
 * The admin's "reset password": a fresh temporary password, returned once,
 * and the must-change flag set again so the person picks their own at the
 * next sign-in. An admin can't issue one for themselves — they change
 * their own password at /account/password like anyone else.
 */
export async function issueTemporaryPassword(
  userId: string,
  requestId: string | null,
): Promise<ActionResult<{ temporaryPassword: string }>> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.issueTemporaryPassword", write(t), await claim("security.issueTemporaryPassword", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await loginSharedWithOtherShelter(userId)) return refuse(e.sharedLogin);
    if (await isCurrentUser(userId)) return refuse(e.cantResetOwnPassword);

    const temporaryPassword = generateTemporaryPassword();
    const admin = createAdminClient();
    const { data: existing, error: lookupError } = await admin.auth.admin.getUserById(userId);
    if (lookupError) {
      if (isUserNotFound(lookupError)) return refuse(e.userNotFound);
      return unexpectedFailure("security.issueTemporaryPassword", lookupError, t.common.somethingWentWrong);
    }

    const { error } = await admin.auth.admin.updateUserById(userId, {
      password: temporaryPassword,
      app_metadata: { ...existing.user.app_metadata, [MUST_CHANGE_PASSWORD]: true },
    });
    if (error) {
      return unexpectedFailure("security.issueTemporaryPassword", error, t.common.somethingWentWrong);
    }

    revalidateSecurity();
    return { ok: true, temporaryPassword };
  }, { storedAs: () => refuse(e.secretShownOnce) });
}

/**
 * Marks a login as having left (0063): they keep their row, their role
 * and their name on past maintenance jobs, but they hold no live role
 * so nothing lets them in, and the assignee picker
 * stops offering them. Reversible with restoreUser().
 */
export async function archiveUser(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.archiveUser", write(t), await claim("security.archiveUser", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await isCurrentUser(userId)) return refuse(t.admin.security.errors.cantArchiveOwnAccount);

    const admin = createAdminClient();
    // This shelter's rows only (0443): the same login may work at another shelter, which this must not archive.
    const { error } = await admin
      .from("user_roles")
      .update({ archived_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("shelter_id", (await actingShelterId()) ?? "00000000-0000-0000-0000-000000000000");
    if (error) {
      return unexpectedFailure("security.archiveUser", error, t.common.somethingWentWrong);
    }
    revalidateSecurity();
    return { ok: true };
  });
}

export async function restoreUser(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.restoreUser", write(t), await claim("security.restoreUser", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);

    const admin = createAdminClient();
    // This shelter's rows only (0443).
    const { error } = await admin
      .from("user_roles")
      .update({ archived_at: null })
      .eq("user_id", userId)
      .eq("shelter_id", (await actingShelterId()) ?? "00000000-0000-0000-0000-000000000000");
    if (error) {
      return unexpectedFailure("security.restoreUser", error, t.common.somethingWentWrong);
    }
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Removes a login outright. Meant for accounts with no history — a typo,
 * a test login, a stranger on the access request queue. Someone who
 * recorded anything can't go: about twenty foreign keys to auth.users
 * (created_by, uploaded_by, updated_by, …) have no delete rule, on
 * purpose, because who recorded what is the history. The database refuses
 * and GoTrue reports it only as "Database error deleting user", which is
 * what that answer means here; the refusal points to Archive instead
 * (docs/decisions.md, 2026-09-26).
 */
export async function deleteUser(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.deleteUser", write(t), await claim("security.deleteUser", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await loginSharedWithOtherShelter(userId)) return refuse(e.sharedLogin);
    if (await isCurrentUser(userId)) return refuse(e.cantDeleteOwnAccount);

    const admin = createAdminClient();
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      if (isUserNotFound(error)) return refuse(e.userNotFound);
      if (/database error deleting user/i.test(error.message)) {
        // Still logged: the raw cause is worth having if it ever isn't a
        // foreign key.
        console.error("[security.deleteUser] refused by the database:", error);
        return refuse(e.hasRecords);
      }
      return unexpectedFailure("security.deleteUser", error, t.common.somethingWentWrong);
    }
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Dismisses an access request: deletes the orphan sign-in. Only ever for
 * a login with no role. The check is made here, against the database, so
 * a stale page (someone approved them a moment ago) or a hand-made call
 * cannot delete a real person; deleteUser is for those, and refuses
 * anyone with records.
 */
export async function dismissAccessRequest(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.dismissAccessRequest", write(t), await claim("security.dismissAccessRequest", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await isCurrentUser(userId)) return refuse(e.cantDeleteOwnAccount);

    const admin = createAdminClient();
    // Any role ANYWHERE means this is not an access request. limit(1): a login may now hold rows at several shelters, and
    // maybeSingle() on two rows is an error, which would report "something went wrong" instead of the refusal below.
    const { data: role, error: roleError } = await admin
      .from("user_roles")
      .select("user_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();
    if (roleError) return unexpectedFailure("security.dismissAccessRequest", roleError, t.common.somethingWentWrong);
    if (role) return refuse(e.alreadyHasAccess);

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      if (isUserNotFound(error)) return refuse(e.userNotFound);
      return unexpectedFailure("security.dismissAccessRequest", error, t.common.somethingWentWrong);
    }
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Removes a login's authenticator app, for a lost or replaced phone: the
 * next time they open Security they set one up again. Done by another
 * admin who has passed 2-step — or by yourself, to move to a new phone
 * while the old one still works. The last resort, with no admin able to
 * pass 2-step, is `scripts/bootstrap-admin.mjs --reset-2step`
 * (docs/decisions.md, 2026-09-27). A session the person already has open
 * drops to aal1 at its next token refresh, within the hour.
 */
export async function resetTwoStep(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.resetTwoStep", write(t), await claim("security.resetTwoStep", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await loginSharedWithOtherShelter(userId)) return refuse(e.sharedLogin);

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.mfa.listFactors({ userId });
    if (error) {
      if (isUserNotFound(error)) return refuse(e.userNotFound);
      return unexpectedFailure("security.resetTwoStep", error, t.common.somethingWentWrong);
    }
    const factors = data.factors.filter((f) => f.factor_type === "totp");
    if (!factors.some(isVerifiedTotp)) return refuse(e.noTwoStep);

    for (const factor of factors) {
      const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({
        id: factor.id,
        userId,
      });
      if (deleteError) {
        return unexpectedFailure("security.resetTwoStep", deleteError, t.common.somethingWentWrong);
      }
    }
    // The reset is the admin's say-so for the replacement: set-up opens.
    const { error: openError } = await admin.auth.admin.updateUserById(userId, {
      app_metadata: { [APPROVED_FACTOR]: null, ...openSetupMetadata() },
    });
    if (openError) return unexpectedFailure("security.resetTwoStep", openError, t.common.somethingWentWrong);
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Opens a first authenticator set-up for a login that has none the app
 * trusts (src/lib/auth/two-step.ts): for the admin who was never prompted,
 * or whose set-up was never opened. Any app that is there but untrusted — a
 * half-finished set-up, or one enrolled around the app — is removed so the
 * person starts clean. A login that has a trusted app uses Reset instead.
 */
export async function allowTwoStepSetup(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  const e = t.admin.security.errors;
  return runWriteAction("security.allowTwoStepSetup", write(t), await claim("security.allowTwoStepSetup", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    if (await loginSharedWithOtherShelter(userId)) return refuse(e.sharedLogin);

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error || !data.user) {
      if (!error || isUserNotFound(error)) return refuse(e.userNotFound);
      return unexpectedFailure("security.allowTwoStepSetup", error, t.common.somethingWentWrong);
    }
    if (trustedTotpFactors(data.user).length > 0) return refuse(e.alreadyHasTwoStep);

    for (const factor of data.user.factors ?? []) {
      const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({
        id: factor.id,
        userId,
      });
      if (deleteError) {
        return unexpectedFailure("security.allowTwoStepSetup", deleteError, t.common.somethingWentWrong);
      }
    }
    const { error: openError } = await admin.auth.admin.updateUserById(userId, {
      app_metadata: { [APPROVED_FACTOR]: null, ...openSetupMetadata() },
    });
    if (openError) {
      return unexpectedFailure("security.allowTwoStepSetup", openError, t.common.somethingWentWrong);
    }
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Approve a login's request to join THIS shelter (#rqoth t3). Asks what approving any access request asks (refuseUnlessAdmin,
 * the same as approveAccessRequest above). The request must be pending at the acting shelter; the role is inserted by
 * attachExistingLogin (a main role HERE only; nothing at the login's other shelter is read or touched), then the request is
 * deleted. The row is read and deleted with the service role: shelter_access_requests has no client grant (0567).
 */
export async function approveJoinRequest(userId: string, roleKey: string, requestId: string | null): Promise<ActionResult> {
  const { t, locale } = await getT();
  return runWriteAction("security.approveJoinRequest", write(t), await claim("security.approveJoinRequest", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    const shelterId = await actingShelterId();
    if (!shelterId) return refuse(t.admin.security.errors.userNotFound);
    const role = await givableRole(roleKey);
    if (!role) return refuse(t.admin.security.errors.invalidRole);

    const admin = createAdminClient();
    const { data: req, error: readError } = await admin
      .from("shelter_access_requests")
      .select("user_id")
      .eq("user_id", userId)
      .eq("shelter_id", shelterId)
      .is("declined_at", null)
      .maybeSingle();
    if (readError) return unexpectedFailure("security.approveJoinRequest", readError, t.common.somethingWentWrong);
    if (!req) return refuse(t.admin.security.errors.userNotFound);
    const { data: got, error: userError } = await admin.auth.admin.getUserById(userId);
    if (userError || !got.user?.email) return refuse(t.admin.security.errors.userNotFound);

    const done = await attachExistingLogin(admin, got.user.email, role, t, locale);
    if (!done?.ok) return (done && "error" in done ? refuse(done.error) : unexpectedFailure("security.approveJoinRequest", "no result", t.common.somethingWentWrong));
    const { error } = await admin.from("shelter_access_requests").delete().eq("user_id", userId).eq("shelter_id", shelterId);
    if (error) console.error("[security.approveJoinRequest] request row not removed", error);
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * Dismiss a join request: marks it declined (who and when). It never calls deleteUser: this is a login that works at
 * another shelter, and its account is not this shelter's to remove.
 */
export async function dismissJoinRequest(userId: string, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.dismissJoinRequest", write(t), await claim("security.dismissJoinRequest", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    const shelterId = await actingShelterId();
    if (!shelterId) return refuse(t.admin.security.errors.userNotFound);
    const { data: { user: me } } = await (await createClient()).auth.getUser();
    const { data, error } = await createAdminClient()
      .from("shelter_access_requests")
      .update({ declined_at: new Date().toISOString(), declined_by: me?.id ?? null })
      .eq("user_id", userId)
      .eq("shelter_id", shelterId)
      .is("declined_at", null)
      .select("user_id");
    if (error) return unexpectedFailure("security.dismissJoinRequest", error, t.common.somethingWentWrong);
    if (!data || data.length === 0) return refuse(t.admin.security.errors.userNotFound);
    revalidateSecurity();
    return { ok: true };
  });
}

/**
 * "Can pay for things" on a sign-in (#whopd t3): whether the login is listed under Who paid on a bill. Chooses who is listed and
 * grants nothing. Admin only like every action here; the table's own policy (0615) also lets bills.all write it. No row reads as off.
 */
export async function setCanPayForThings(userId: string, on: boolean, requestId: string | null): Promise<ActionResult> {
  const { t } = await getT();
  return runWriteAction("security.setCanPayForThings", write(t), await claim("security.setCanPayForThings", requestId), async () => {
    const denied = await refuseUnlessAdmin(t);
    if (denied) return denied;
    if (!(await userInActingShelter(userId))) return refuse(t.admin.security.errors.userNotFound);
    const shelterId = await actingShelterId();
    if (!shelterId) return refuse(t.admin.security.errors.userNotFound);
    const { error } = await createAdminClient()
      .from("login_pay_settings")
      .upsert({ shelter_id: shelterId, user_id: userId, can_pay_for_things: on, updated_at: new Date().toISOString() }, { onConflict: "shelter_id,user_id" });
    if (error) return unexpectedFailure("security.setCanPayForThings", error, t.common.somethingWentWrong);
    revalidatePath("/bills", "layout");
    revalidateSecurity();
    return { ok: true };
  });
}
