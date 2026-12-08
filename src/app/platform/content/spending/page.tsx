import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { stepUpHref, hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";
import { toCosts, type CostRow } from "@/lib/site/spending";
import { SpendingEditor } from "./SpendingEditor";

/** The project's own costs (#cstrn), gated exactly as /platform/content is: a list of people (is_product_admin()), not a role and not a card. */
export default async function SpendingEditorPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isProductAdmin())) notFound();
  const { t } = await getT();
  const e = t.admin.productAdmin.content.spendingEditor;
  const [{ data, error }, twoStep] = await Promise.all([supabase.from("public_platform_costs").select("*").returns<CostRow[]>(), hasTwoStep()]);
  if (error) throw new Error(error.message);
  const costs = toCosts(data ?? []);
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <a href="/platform/content" className="text-sm font-medium text-primary underline">
          ← {t.admin.productAdmin.content.title}
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">{e.title}</h1>
        <p className="mt-1 max-w-prose text-sm text-muted">{e.hint}</p>
      </div>
      <SpendingEditor key={JSON.stringify(costs)} costs={costs} canWrite={twoStep} stepUpPath={stepUpHref("/platform/content/spending")} />
    </main>
  );
}
