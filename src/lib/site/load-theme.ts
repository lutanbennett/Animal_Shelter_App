import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { parseSiteTheme, type SiteTheme } from "@/lib/site/theme";

/**
 * This request's shelter's theme, for the <html> attribute. Reads the same shelter-scoped view every public page reads, so it
 * answers for the shelter the host names. Any failure is the standard palette: a page must always render.
 */
export const loadSiteTheme = cache(async (): Promise<SiteTheme | null> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("public_site_content").select("colour_scheme").eq("id", true).limit(1).maybeSingle();
    return parseSiteTheme((data as { colour_scheme?: string | null } | null)?.colour_scheme);
  } catch {
    return null;
  }
});
