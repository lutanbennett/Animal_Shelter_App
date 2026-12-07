import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A shelter's plain export in the private bucket "shelter-exports" (0495). No storage policy exists, so only the service role
 * reaches it. Every path handed to signExportFile() has come from a database function that said yes: shelter_export_link_claim
 * for the holder of a link, product_admin_shelter_export_file for the product administrator. Nothing takes a path from a visitor.
 */
export const hashLinkToken = (token: string) => createHash("sha256").update(token).digest("hex");
const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type LinkFile = { shelter_name: string; file: string; used: boolean; expires_at: string };

export async function linkFiles(token: string): Promise<LinkFile[]> {
  if (!LINK_TOKEN.test(token)) return [];
  const { data } = await createAdminClient().rpc("shelter_export_link_files", { p_token_hash: hashLinkToken(token) });
  return (data ?? []) as LinkFile[];
}

/** Uses up the link's one go at this file. Null = refused. */
export async function claimLinkFile(token: string, file: string): Promise<string | null> {
  if (!LINK_TOKEN.test(token)) return null;
  const { data } = await createAdminClient().rpc("shelter_export_link_claim", { p_token_hash: hashLinkToken(token), p_file: file });
  return typeof data === "string" ? data : null;
}

/** A 60-second address for one stored object, saved under its own name. */
export async function signExportFile(path: string): Promise<string | null> {
  const { data } = await createAdminClient()
    .storage.from("shelter-exports")
    .createSignedUrl(path, 60, { download: path.slice(path.indexOf("/") + 1) });
  return data?.signedUrl ?? null;
}
