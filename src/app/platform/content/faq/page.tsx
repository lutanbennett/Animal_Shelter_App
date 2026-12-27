import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { stepUpHref, hasTwoStep } from "@/lib/auth/two-step";
import { isProductAdmin } from "@/lib/auth/product-admin";
import { getT } from "@/lib/i18n/get-t";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isPlatformHostname, platformHost, requestHost } from "@/lib/site-hosts";
import { createClient } from "@/lib/supabase/server";
import { loadProductPage } from "@/lib/site/product-content";
import { FAQ_PAGE, FAQ_SEED_SOURCES, faqItems } from "@/lib/site/faq-content";
import { FaqEditor } from "./FaqEditor";

/** The product FAQ's questions (#fqcon), gated exactly as /platform/content is: a list of people (is_product_admin()), not a role and not a card. */
export default async function FaqEditorPage() {
  const h = await headers();
  if (platformHost() && !isPlatformHostname(requestHost((n) => h.get(n)) ?? "")) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await isProductAdmin())) notFound();
  const { t } = await getT();
  const f = t.admin.productAdmin.content.faqEditor;
  const [content, twoStep] = await Promise.all([loadProductPage(supabase, FAQ_PAGE), hasTwoStep()]);
  const { live, removed } = faqItems(content, (await getDictionary("en")).admin.productAdmin.faq.items, (await getDictionary("th")).admin.productAdmin.faq.items, FAQ_SEED_SOURCES);
  return (
    <main className="flex flex-1 flex-col gap-6 p-6">
      <div>
        <a href="/platform/content" className="text-sm font-medium text-primary underline">
          ← {t.admin.productAdmin.content.title}
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-foreground">{f.title}</h1>
        <p className="mt-1 max-w-prose text-sm text-muted">{f.hint}</p>
      </div>
      <FaqEditor initialLive={live} initialRemoved={removed} canWrite={twoStep} stepUpPath={stepUpHref("/platform/content/faq")} />
    </main>
  );
}
