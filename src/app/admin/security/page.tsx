import { redirect } from "next/navigation";
import { accessRequestsAmong, listUsersOfShelter } from "@/lib/auth/access-requests";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { TWO_STEP_PATH, hasTwoStep, isSetupOpen, trustedTotpFactors } from "@/lib/auth/two-step";
import { userNameOf } from "@/lib/auth/user-name";
import { createAdminClient } from "@/lib/supabase/admin";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { getT } from "@/lib/i18n/get-t";
import { mustChangePassword } from "@/lib/auth/password-change";
import { AccessRequests, type AccessRequest } from "./AccessRequests";
import { UsersTable, type ExtraRole, type SecurityUser } from "./UsersTable";
import { CoversEnding, type EndingCover } from "./CoversEnding";
import { todayIso, addDaysIso } from "@/lib/format";
import { listJoinRequests } from "@/lib/auth/join-requests";
import { loadRoleOptions } from "./role-options";
import { dbErrorTextOrNull } from "@/lib/db-error-text";

/** How far ahead a cover that is about to end is listed. */
const COVER_WARNING_DAYS = 7;

export default async function SecurityPage() {
  const currentUser = await requireAdminUser();
  // Not signed in with the authenticator app yet this session: the
  // step-up first (src/lib/auth/two-step.ts). The actions check again.
  if (!(await hasTwoStep())) redirect(TWO_STEP_PATH);
  const { t } = await getT();

  const admin = createAdminClient();
  // The service role sees every shelter: each read below names the acting shelter itself. No shelter, no rows.
  const shelterId = await actingShelterId();
  const noShelter = "00000000-0000-0000-0000-000000000000";

  const [authUsersResult, rolesResult, roleOptionsResult, clinicsResult, doctorsResult] = await Promise.all([
    listUsersOfShelter(admin, shelterId),
    // roles(key): the role row (0132), so a configured role shows as itself and not as the enum it borrows.
    // Every row, not just the main one: a login may also hold additional roles for a while (0196).
    admin.from("user_roles").select("user_id, archived_at, is_main, starts_on, ends_on, roles(key)")
      .eq("shelter_id", shelterId ?? noShelter),
    // Every role, for the pickers: live ones to choose, retired ones to name on a login still holding one.
    loadRoleOptions(admin, shelterId),
    admin.from("suppliers").select("id, name").eq("is_vet", true).eq("shelter_id", shelterId ?? noShelter).order("name"),
    // Doctors with the clinics they work at: a doctor login's clinics are its
    // linked doctor's (0125).
    admin
      .from("doctors")
      .select("id, name, user_id, doctor_clinics(clinic_id, active)")
      .eq("shelter_id", shelterId ?? noShelter)
      .order("name"),
  ]);

  type RoleRow = {
    user_id: string;
    archived_at: string | null;
    is_main: boolean;
    starts_on: string | null;
    ends_on: string | null;
    roles: { key: string } | null;
  };
  const roleRows = (rolesResult.data ?? []) as unknown as RoleRow[];
  const today = todayIso();
  // Additional roles still in force or to come; one that has run out is the end of that cover, not a row to show.
  const extrasByUserId = new Map<string, ExtraRole[]>();
  for (const r of roleRows) {
    if (r.is_main || r.archived_at || !r.roles || (r.ends_on && r.ends_on < today)) continue;
    extrasByUserId.set(r.user_id, [
      ...(extrasByUserId.get(r.user_id) ?? []),
      { role: r.roles.key, startsOn: r.starts_on, endsOn: r.ends_on },
    ]);
  }
  const roleByUserId = new Map(
    roleRows.filter((r) => r.is_main).map((r) => [
      r.user_id,
      {
        role: r.roles?.key ?? null,
        archivedAt: r.archived_at ?? null,
      },
    ]),
  );
  const clinics = (clinicsResult.data ?? []).map((c) => ({ id: c.id as string, label: c.name as string }));

  const clinicName = new Map((clinicsResult.data ?? []).map((c) => [c.id as string, c.name as string]));
  type DoctorLink = { clinic_id: string; active: boolean };
  const doctorRows = (doctorsResult.data ?? []).map((d) => ({
    id: d.id as string,
    name: d.name as string,
    userId: (d.user_id as string | null) ?? null,
    clinics: ((d.doctor_clinics ?? []) as DoctorLink[])
      .filter((l) => l.active)
      .map((l) => clinicName.get(l.clinic_id) ?? "")
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b)),
  }));
  const doctorByUserId = new Map(doctorRows.filter((d) => d.userId).map((d) => [d.userId as string, d]));
  const unlinkedDoctors = doctorRows
    .filter((d) => !d.userId)
    .map((d) => ({ id: d.id, name: d.name, clinics: d.clinics }));

  const authUsers = authUsersResult.users;

  // Who has an authenticator app set up: asked per login (a shelter's handful), in parallel. A failed lookup shows as not
  // set up; Reset re-checks.
  const twoStepByUserId = new Map(
    await Promise.all(
      authUsers
        .filter((u) => roleByUserId.has(u.id))
        .map(async (u) => {
          const { data } = await admin.auth.admin.mfa.listFactors({ userId: u.id });
          // Only an app Security would accept counts as set up (two-step.ts).
          const factors = data?.factors ?? [];
          return [
            u.id,
            trustedTotpFactors({ factors, app_metadata: u.app_metadata }).length > 0,
          ] as const;
        }),
    ),
  );

  // No role = can't get in. Those are the access requests (the same
  // definition System status counts); everyone else is the users table.
  const requests: AccessRequest[] = accessRequestsAmong(authUsers, roleByUserId)
    .map((u) => ({
      id: u.id,
      email: u.email ?? "(no email)",
      name:
        (typeof u.user_metadata?.full_name === "string" && u.user_metadata.full_name) ||
        (typeof u.user_metadata?.name === "string" && u.user_metadata.name) ||
        null,
      provider: typeof u.app_metadata?.provider === "string" ? u.app_metadata.provider : "email",
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Logins that also hold a role at another shelter (#rqoth t7): the actions refuse delete / password / two-step for them.
  const sharedIds = new Set<string>();
  if (shelterId && authUsers.length > 0) {
    const { data: others } = await admin
      .from("user_roles")
      .select("user_id")
      .in("user_id", authUsers.map((u) => u.id))
      .neq("shelter_id", shelterId);
    for (const r of others ?? []) sharedIds.add(r.user_id as string);
  }

  // Logins of another shelter that asked to join this one (#rqoth t3): same list, approve adds a role here only.
  for (const j of await listJoinRequests(shelterId)) {
    requests.push({ id: j.userId, email: j.email, name: j.name, provider: j.provider, createdAt: j.requestedAt, lastSignInAt: null, join: true });
  }
  requests.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const payRows = await admin.from("login_pay_settings").select("user_id, can_pay_for_things").eq("shelter_id", shelterId ?? noShelter);
  const canPay = new Set((payRows.data ?? []).filter((r) => r.can_pay_for_things).map((r) => r.user_id as string));

  const users: SecurityUser[] = authUsers
    .filter((u) => roleByUserId.has(u.id))
    .map((u) => ({
      id: u.id,
      email: u.email ?? "(no email)",
      name: userNameOf(u),
      role: roleByUserId.get(u.id)?.role ?? null,
      archivedAt: roleByUserId.get(u.id)?.archivedAt ?? null,
      extraRoles: (extrasByUserId.get(u.id) ?? []).sort((a, b) => (a.endsOn ?? "9999").localeCompare(b.endsOn ?? "9999")),
      doctor: doctorByUserId.get(u.id)
        ? { id: doctorByUserId.get(u.id)!.id, name: doctorByUserId.get(u.id)!.name, clinics: doctorByUserId.get(u.id)!.clinics }
        : null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      mustChangePassword: mustChangePassword(u),
      sharedWithOtherShelter: sharedIds.has(u.id),
      twoStep: twoStepByUserId.get(u.id) ?? false,
      twoStepSetupOpen: isSetupOpen(u),
      canPay: canPay.has(u.id),
    }))
    // People who have left (0063) sit under the current team.
    .sort(
      (a, b) =>
        Number(!!a.archivedAt) - Number(!!b.archivedAt) || a.email.localeCompare(b.email),
    );

  // Covers that run out within the week, so nobody is surprised on the day the second role stops counting.
  const weekAhead = addDaysIso(today, COVER_WARNING_DAYS);
  const endingCovers: EndingCover[] = users
    .filter((u) => !u.archivedAt)
    .flatMap((u) =>
      u.extraRoles
        .filter((x) => x.endsOn && x.endsOn <= weekAhead)
        .map((x) => ({ userId: u.id, who: u.name ?? u.email, role: x.role, endsOn: x.endsOn as string })),
    )
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn) || a.who.localeCompare(b.who));

  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {t.admin.security.title}
        </h1>
        <p className="text-sm text-muted">{t.admin.security.subtitle}</p>
      </div>

      {authUsersResult.error && (
        <p className="text-sm text-danger">
          {t.admin.security.couldntLoadUsers}: {authUsersResult.error}
        </p>
      )}
      {(rolesResult.error || roleOptionsResult.error) && (
        <p className="text-sm text-danger">
          {t.admin.security.couldntLoadRoles}: {await dbErrorTextOrNull("admin.security", rolesResult.error ?? roleOptionsResult.error)}
        </p>
      )}

      <AccessRequests requests={requests} roles={roleOptionsResult.roles} />
      <CoversEnding covers={endingCovers} roles={roleOptionsResult.roles} />
      <UsersTable
        users={users}
        roles={roleOptionsResult.roles}
        clinics={clinics}
        unlinkedDoctors={unlinkedDoctors}
        currentUserId={currentUser.id}
      />
    </main>
  );
}
