import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getAppEnv } from "@/lib/app-env";
import { hasTwoStep, stepUpHref } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";
import { COPY_TABLES } from "../../../../worker/uat-refresh-plan.mjs";
import { UatRefreshPanel, type RefreshRun, type RefreshTable } from "./UatRefreshPanel";

/**
 * Refresh UAT from production (#uatrf t7; docs/decisions/2026-12-14-uat-refresh-app.md). Gated exactly as /platform/content is:
 * the product administrators' list (is_product_admin()), not a role and not a card. Reading needs only that (0538's reads, like
 * 0411's, stay at aal1); Start and Stop need the second step, and are drawn only with it, because their functions ask for it.
 */
export default async function UatRefreshPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isProductAdmin())) notFound();
  const { t } = await getT();
  const [{ data: runs, error }, twoStep] = await Promise.all([supabase.rpc("product_admin_uat_refresh_runs", { p_limit: 10 }), hasTwoStep()]);
  // A failed read must not look like "no refresh has been run". The database's own words go to the log, not the screen
  // (0538 refuses in English; scripts/check-sql-refusal-keys.mjs holds a caller to not forwarding them).
  if (error) {
    console.error(`uat-refresh: reading the runs failed: ${error.code} ${error.message}`);
    throw new Error("The UAT refresh record could not be read.");
  }
  const list = (runs ?? []) as RefreshRun[];
  let tables: RefreshTable[] = [];
  if (list[0]) {
    const { data, error: tablesError } = await supabase.rpc("product_admin_uat_refresh_tables", { p_run: list[0].id });
    if (tablesError) {
      console.error(`uat-refresh: reading the run's tables failed: ${tablesError.code} ${tablesError.message}`);
      throw new Error("The UAT refresh record could not be read.");
    }
    tables = (data ?? []) as RefreshTable[];
  }
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <a href="/platform" className="text-sm font-medium text-primary underline">
          ← {t.admin.productAdmin.content.back}
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">{t.admin.productAdmin.uatRefresh.title}</h1>
        <p className="mt-1 max-w-prose text-sm text-muted">{t.admin.productAdmin.uatRefresh.intro}</p>
      </div>
      <UatRefreshPanel
        runs={list}
        tables={tables}
        totalTables={COPY_TABLES.length}
        canWrite={twoStep}
        isProduction={getAppEnv() === "production"}
        stepUpPath={stepUpHref("/platform/uat-refresh")}
      />
    </main>
  );
}
