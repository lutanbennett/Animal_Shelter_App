import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDemoShelter } from "@/lib/auth/demo-guest";
import { getT } from "@/lib/i18n/get-t";
import { enterDemo } from "./actions";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** The demo shelter's front door (#trial): one button, nothing to type. Not found on every other shelter's address. */
export default async function DemoPage({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  if (!(await isDemoShelter())) notFound();
  const { failed } = await searchParams;
  const { t } = await getT();
  const d = t.admin.productAdmin.demo;
  return (
    <main data-public-site data-product-site className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-foreground">{d.title}</h1>
      <p className="max-w-prose text-sm text-muted">{d.intro}</p>
      {failed && <p role="alert" className="max-w-prose text-sm text-red-700">{d.failed}</p>}
      <form action={enterDemo}>
        <button type="submit" className="min-h-11 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
          {d.enter}
        </button>
      </form>
    </main>
  );
}
