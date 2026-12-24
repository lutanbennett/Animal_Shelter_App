"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ROUTES } from "@/lib/permissions/routes";
import { SEEN_COOKIE, parseSeen } from "@/lib/menu/new-pages";

/** Dismiss a page's New mark (#nvsix t8). Layout only: it records a page path in a cookie and grants nothing. */
export async function dismissNewPage(formData: FormData): Promise<void> {
  const route = String(formData.get("route") ?? "");
  if (!ROUTES.some((r) => r.path === route)) return;
  const jar = await cookies();
  const seen = parseSeen(jar.get(SEEN_COOKIE)?.value);
  if (!seen.includes(route)) seen.push(route);
  jar.set(SEEN_COOKIE, seen.join(","), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true });
  revalidatePath("/hub/[hub]", "page");
}
