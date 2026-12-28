import { cookies, headers } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getLocale } from "@/lib/i18n/get-locale";
import { authCookieOptions } from "./cookie-options";
import { SHELTER_HEADER, requestShelterHeaders, shelterHeaders } from "./shelter-header";

/**
 * Supabase client for use in Server Components, Route Handlers, and Server
 * Actions. Reads/writes the auth session via Next.js cookies so RLS policies
 * (supabase/migrations/0001_initial_schema.sql) see the signed-in user.
 */
export async function createClient(options: { shelterId?: string } = {}) {
  const cookieStore = await cookies();
  // The shelter the Worker mapped this host to (worker/shelter.mjs); none means the database returns no rows.
  // `shelterId` is for a screen that reads several of the login's shelters in turn (the vet's list, #vtmod t5). It picks which rows
  // exist and grants nothing: every policy and function still asks this login's cards at that shelter.
  const shelter = options.shelterId
    ? shelterHeaders(options.shelterId)
    : requestShelterHeaders((await headers()).get(SHELTER_HEADER));

  // The language this person is working in. The database reads it to say what language a saved text is in
  // (private.source_language, 0499); it grants nothing.
  const authorLang = await getLocale();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: authCookieOptions,
      global: { headers: { ...shelter, "x-author-lang": authorLang } },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a Server Component with no request context to
            // write to — safe to ignore as long as the proxy refreshes
            // the session (src/proxy.ts).
          }
        },
      },
    },
  );
}
