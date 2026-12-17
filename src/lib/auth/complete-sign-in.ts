import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadSessionRole, signedInLandingPath } from "@/lib/auth/app-access";
import { getPublicSiteState } from "@/lib/public-site-request";
import { NEXT_COOKIE, NEXT_COOKIE_PATH, resolveNext } from "@/lib/auth/next-cookie";
import { CHOOSER_PATH, isChooserPath } from "@/lib/auth/chooser-path";
import { frontDoorLanding, onFrontDoor } from "@/lib/auth/front-door";
import { PASSWORD_CHANGE_PATH, RECOVERY_LANDING } from "@/lib/auth/password-change";
import { ACCESS_REQUESTED_PATH } from "@/lib/auth/next-path";
import { ADOPTER_PATH, loadAdopterScope } from "@/lib/adopter/scope";
import { actingShelterId } from "@/lib/supabase/acting-shelter";

/**
 * Everything that happens AFTER a session exists, shared by the two ways of getting one: /auth/callback (a PKCE code: Google,
 * Microsoft, an older emailed link) and /auth/confirm (an emailed link's token hash, #lnkbr). A person with no user_roles row is
 * signed out again, whichever door they used, so the two cannot drift apart.
 */
export async function completeSignIn(
  request: NextRequest,
  supabase: SupabaseClient,
  origin: string,
  { recovery = false }: { recovery?: boolean } = {},
): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const role = await loadSessionRole(supabase);
  // An adopter holds no staff card; a verified email that is a live contact is sent to the page for sending news (#l5gxn).
  if (!role?.entersApp && (await loadAdopterScope(supabase))) {
    return NextResponse.redirect(`${origin}${recovery ? RECOVERY_LANDING : ADOPTER_PATH}`);
  }
  // The platform front door (#fdsgn): no shelter here by design, so a role-less login is asked what it holds ACROSS shelters.
  if (!role && (await onFrontDoor())) {
    const landing = await frontDoorLanding(supabase, resolveNext(request.cookies.get(NEXT_COOKIE)?.value, searchParams.get("next")));
    if (!landing) await supabase.auth.signOut();
    const to = landing ? (recovery ? RECOVERY_LANDING : landing) : "/login?error=no_platform";
    const done = NextResponse.redirect(`${origin}${to}`);
    done.cookies.delete({ name: NEXT_COOKIE, path: NEXT_COOKIE_PATH });
    return done;
  }
  // The shelter chooser (#apxld): a login with roles only at shelters may land there from the host that has none.
  if (!role && !(await actingShelterId())) {
    const wanted = resolveNext(request.cookies.get(NEXT_COOKIE)?.value, searchParams.get("next"));
    if (isChooserPath(wanted)) {
      const done = NextResponse.redirect(`${origin}${CHOOSER_PATH}`);
      done.cookies.delete({ name: NEXT_COOKIE, path: NEXT_COOKIE_PATH });
      return done;
    }
  }
  if (!role) {
    // A login with no role at this shelter is shown what is true and kept signed in (#rqoth.t5): its sign-in IS the
    // access request an administrator sees, or it holds a role at another shelter. It used to be signed out here with
    // `?error=no_role`, so the person met a refusal and never learned that they had asked for anything.
    if (await actingShelterId()) {
      const done = NextResponse.redirect(`${origin}${ACCESS_REQUESTED_PATH}`);
      done.cookies.delete({ name: NEXT_COOKIE, path: NEXT_COOKIE_PATH });
      return done;
    }
    await supabase.auth.signOut();
    // No shelter on the request: this host is not registered, so say the site is not set up, not that the account has no role (#hostx).
    return NextResponse.redirect(`${origin}/login?error=no_site`);
  }

  // A public viewer lands on the home page (src/lib/auth/app-access.ts) —
  // but a password-recovery link goes to the change-password page, which
  // every account may use, so that is so for anyone. (A ?next= naming that
  // page is still honoured, for links minted before #rstsk.)
  // Cookie first, then a legacy ?next= (see next-cookie.ts); safeNextPath runs inside resolveNext on the way in.
  const next = resolveNext(request.cookies.get(NEXT_COOKIE)?.value, searchParams.get("next"));
  const landing = recovery
    ? RECOVERY_LANDING
    : next?.startsWith(PASSWORD_CHANGE_PATH) ? next : signedInLandingPath(role, next, await getPublicSiteState());
  const done = NextResponse.redirect(`${origin}${landing}`);
  done.cookies.delete({ name: NEXT_COOKIE, path: NEXT_COOKIE_PATH });
  return done;
}
