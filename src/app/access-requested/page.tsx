import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { loginLogo } from "@/lib/login-identity";
import { getT } from "@/lib/i18n/get-t";
import { loadSiteContent } from "@/lib/site/content";
import { loadSessionRole } from "@/lib/auth/app-access";
import { DEFAULT_SIGNED_IN_PATH } from "@/lib/auth/next-path";
import { createClient } from "@/lib/supabase/server";
import { actingShelterId } from "@/lib/supabase/acting-shelter";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { SignOutButton } from "../login/SignOutButton";
import { AskAgain } from "./AskAgain";
import { askAgainLeft, ownJoinRequestState, recordJoinRequest } from "@/lib/auth/join-requests";
import { forgetWaitingAccessRequests } from "@/lib/status/access-requests";
import { ADOPTER_PATH, loadAdopterScope } from "@/lib/adopter/scope";

export const metadata: Metadata = { robots: { index: false } };

/**
 * /access-requested (#rqoth.t5) — what a signed-in login with no role at this shelter sees. It stays signed in; Sign out
 * is its way on.
 *
 * ARRIVING HERE IS THE REQUEST (#pgchk, Lutan 2026-12-29): the page writes the shelter_access_requests row itself. It
 * used to claim the login was already on the Security list, which stopped being true with CR-02 (2026-12-25), and the
 * only thing that asked was a button under that claim. The words do not explain how the request travels.
 *
 * A login whose role here was archived is not a new request, and a declined one is reopened only by pressing Ask again (three a day). An adopter is not asking
 * to be staff and is sent to its own page. What the login holds comes from `my_shelters()`, about `auth.uid()` only.
 */
export default async function AccessRequestedPage() {
  const supabase = await createClient();
  const [{ t }, role] = await Promise.all([getT(), loadSessionRole(supabase)]);
  // A login whose cards open the app has no business here; one with a role but no cards belongs on /no-access, which the
  // proxy already sends it to. Either way this page is only for a login with no role at all at this shelter.
  if (role) redirect(role.entersApp ? DEFAULT_SIGNED_IN_PATH : "/");

  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");
  if (await loadAdopterScope(supabase)) redirect(ADOPTER_PATH);

  const [shelterId, { data: held }, logo, content] = await Promise.all([
    actingShelterId(),
    supabase.rpc("my_shelters"),
    loginLogo(),
    loadSiteContent(supabase),
  ]);
  const shelters = (held ?? []) as { shelter_id: string }[];
  const here = shelters.some((s) => s.shelter_id === shelterId);
  const shelterEmail = content?.contact_email?.trim() || undefined;
  const a = t.accessRequested;
  let asked = here ? "none" : await ownJoinRequestState(user.id, shelterId);
  if (!here && asked === "none" && (await recordJoinRequest(user.id, shelterId))) {
    asked = "pending";
    forgetWaitingAccessRequests();
  }
  const left = asked === "declined" ? await askAgainLeft(user.id) : 0;
  const { title, body } = here
    ? { title: a.withdrawnTitle, body: a.withdrawnBody(shelterEmail) }
    : asked === "pending"
      ? { title: a.pageTitle, body: a.body }
      : asked === "declined"
        ? { title: a.declinedTitle, body: a.declinedBody }
        : { title: a.failedTitle, body: a.failedBody };

  return (
    <div className="flex flex-1 items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex justify-center">
          <LanguageSwitcher />
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white p-2">
            <Image src={logo.src} alt={t.login.heading} width={72} height={72} className="object-contain" priority unoptimized={logo.unoptimized} />
          </span>
          <h1 className="text-center text-xl font-semibold text-foreground">{title}</h1>
          <p className="text-center text-sm text-muted">{body}</p>
          {user.email && <p className="text-center text-sm text-muted">{a.signedInAs(user.email)}</p>}
        </div>
        {asked === "declined" &&
          (left > 0 ? (
            <AskAgain label={a.askAgain} sending={a.asking} failed={a.failedBody} />
          ) : (
            <p className="text-center text-sm text-muted">{a.askLimit}</p>
          ))}
        {shelterEmail && (
          <p className="text-center text-sm">
            <a href={`mailto:${shelterEmail}`} className="font-medium text-primary hover:underline">
              {shelterEmail}
            </a>
          </p>
        )}
        <div className="flex justify-center">
          <SignOutButton className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-foreground hover:text-primary" />
        </div>
        <Link
          href="/"
          className="flex min-h-11 items-center justify-center text-sm font-medium text-muted hover:text-foreground"
        >
          {t.login.backToHome}
        </Link>
      </div>
    </div>
  );
}
