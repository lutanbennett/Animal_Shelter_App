import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/get-t";
import { todayIso } from "@/lib/format";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/next-path";
import { TWO_STEP_PATH, getAssuranceLevel } from "@/lib/auth/two-step";
import { can, entersApp } from "@/lib/permissions/can";
import { loadPermissions } from "@/lib/permissions/load";
import { loadMyAccessRequestTasks } from "@/lib/my-tasks/access-requests";
import { loadMyMaintenanceTasks } from "@/lib/my-tasks/maintenance";
import { loadMyRecurringTasks } from "@/lib/my-tasks/recurring";
import { loadMyDoneToday } from "@/lib/my-tasks/done-today";
import type { MyTaskSection } from "@/lib/my-tasks/types";
import { MyTaskList } from "./MyTaskList";
import { anyRoleHoldsACard } from "@/lib/onboarding/facts";

/**
 * /my — "what I need to do today": the work assigned to the signed-in
 * person, one section per source, each grouped overdue / today / later /
 * no date. Waiting access requests come first for admins — someone is
 * locked out until they are dealt with — then recurring jobs (0095), the
 * day's routine, then maintenance. The others (clinic trips, medication rounds, stock orders)
 * plug in as further loaders returning the same MyTask shape
 * (src/lib/my-tasks/types.ts).
 *
 * A source the reader's role can't read is skipped rather than loaded
 * empty — doctors have no maintenance policy, so theirs is the empty state.
 */
export default async function MyPage() {
  const { t, locale } = await getT();
  const supabase = await createClient();
  const today = todayIso();

  const [{ data: auth }, perms] = await Promise.all([
    supabase.auth.getUser(),
    loadPermissions(),
  ]);
  const userId = auth.user?.id;

  const sections: MyTaskSection[] = userId
    ? await Promise.all([
        ...(perms?.isAdmin ? [loadMyAccessRequestTasks(t)] : []),
        ...(perms && entersApp(perms) ? [loadMyRecurringTasks(supabase, userId, perms.roles, t, today)] : []),
        ...(can(perms, "maintenance.jobs", "read")
          ? [loadMyMaintenanceTasks(supabase, userId, can(perms, "maintenance.progress"), t, locale)]
          : []),
      ])
    : [];

  const done = userId
    ? await loadMyDoneToday(supabase, userId, today, locale)
    : { items: [], error: null };

  // An admin whose login has no authenticator app is prompted until it does.
  const needsTwoStep = !!perms?.isAdmin && !(await getAssuranceLevel()).enrolled;

  // #onbwz: while no role holds a card, only Admin can do anything, so Admin's first screen points at the setup steps.
  const needsSetup = !!perms?.isAdmin && !(await anyRoleHoldsACard());

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t.my.pageTitle}</h1>
        <p className="text-sm text-muted">{t.my.pageSubtitle}</p>
      </div>

      {needsSetup && (
        <section className="flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 p-4">
          <p className="max-w-prose text-sm text-foreground">{t.admin.setup.banner}</p>
          <Link href="/admin/setup" className="w-fit text-sm font-medium text-primary underline">
            {t.admin.setup.bannerLink}
          </Link>
        </section>
      )}

      {needsTwoStep && (
        <section className="flex flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 p-4">
          <h2 className="font-semibold text-foreground">{t.my.twoStepBanner.title}</h2>
          <p className="max-w-prose text-sm text-foreground">{t.my.twoStepBanner.about}</p>
          <Link href={TWO_STEP_PATH} className="w-fit text-sm font-medium text-primary underline">
            {t.my.twoStepBanner.open}
          </Link>
        </section>
      )}

      <MyTaskList
        sections={sections}
        doneToday={done.items}
        today={today}
        canManage={can(perms, "recurring.manage")}
        canEditMaintenance={can(perms, "maintenance.progress")}
        canRecordRecurring={can(perms, "recurring.do_any") || can(perms, "recurring.do_own")}
      />
    </main>
  );
}
