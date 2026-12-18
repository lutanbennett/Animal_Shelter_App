import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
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
import { AskToJoin } from "./AskToJoin";
import { ownJoinRequestState } from "@/lib/auth/join-requests";

export const metadata: Metadata = { robots: { index: false } };

/**
 * /access-requested (#rqoth.t5) — what a signed-in login with no role at this shelter sees. Before 2026-12-17 every
 * landing path signed that login out again with `/login?error=no_role`: the person met a refusal, learned nothing, and
 * had no way to tell that their sign-in IS the access request an administrator sees on Settings → Security. They stay
 * signed in here instead, and Sign out is their way on.
 *
 * THREE READINGS, told apart by what the login HOLDS and never by a role name or key, because only one of them is true
 * at a time and the other two would be a lie:
 *   - nothing anywhere — an access request (src/lib/auth/access-requests.ts), and the only state in which an
 *     administrator really can see this person on Settings → Security;
 *   - a role at ANOTHER shelter only — `listUsersOfShelter()` leaves this login out, so nobody here can see it. That is
 *     #rqoth itself, and until it is built the honest thing is to say so;
 *   - a row at THIS shelter while `my_permissions()` answers nothing — the role was archived (0063), so the person had
 *     access and no longer does, which is neither of the above.
 * Nobody is mailed about any of them (#acreq), so no wording here says that anyone was told.
 *
 * What the login holds comes from `my_shelters()` (0433/0439), which answers about `auth.uid()` only and is callable by
 * the login itself — no service-role client, so this page reads nothing it is not entitled to read.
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

  const [shelterId, { data: held }, logo, content] = await Promise.all([
    actingShelterId(),
    supabase.rpc("my_shelters"),
    loginLogo(),
    loadSiteContent(supabase),
  ]);
  const shelters = (held ?? []) as { shelter_id: string }[];
  const here = shelters.some((s) => s.shelter_id === shelterId);
  const elsewhere = !here && shelters.length > 0;
  const shelterEmail = content?.contact_email?.trim() || undefined;
  const a = t.accessRequested;
  const asked = elsewhere ? await ownJoinRequestState(user.id, shelterId) : "none";
  const { title, body } = here
    ? { title: a.withdrawnTitle, body: a.withdrawnBody(shelterEmail) }
    : elsewhere
      ? asked === "pending"
        ? { title: a.askedTitle, body: a.askedBody }
        : { title: a.elsewhereTitle, body: a.elsewhereBody(shelterEmail) }
      : { title: a.pageTitle, body: a.body(shelterEmail) };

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
        {elsewhere && asked === "none" && <AskToJoin label={a.askButton} sending={a.asking} />}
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
