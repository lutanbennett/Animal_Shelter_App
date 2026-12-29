import { HomeSwitchSelect } from "@/components/HomeSwitchSelect";
import type { HomeRole } from "@/lib/home/roles";
import { getT } from "@/lib/i18n/get-t";
import { labelOr } from "@/lib/i18n/labels";

/**
 * Admin's switch between home screens: Settings, then every role that has one (§8). It is how
 * the Director sees exactly what the 2IC sees when the 2IC rings to say something is wrong, so
 * it names the roles as they are, and lists whichever exist. A drop-down, so the screen below
 * stays near the top however many roles there are (#pgchk t125).
 *
 * It is drawn only for Admin, and that is cosmetic: /home/[role] refuses everyone else itself.
 * `current` is "settings" or a role key.
 */
export async function HomeSwitch({ roles, current }: { roles: HomeRole[]; current: string }) {
  const { t, locale } = await getT();
  const items = [
    { key: "settings", href: "/admin", label: t.appHome.settings },
    ...roles.map((r) => ({ key: r.key, href: `/home/${r.key}`, label: labelOr(r.labels, "name", locale, r.name) })),
  ];
  return <HomeSwitchSelect key={current} label={t.appHome.switchLabel} items={items} current={current} />;
}
