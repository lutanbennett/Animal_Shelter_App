// Where dev-signin.mjs --product-admin may run (#dvpad). ALLOW-LIST, keyed on the Supabase project ref the script is
// actually pointed at (read from the env file by projectRef()), never on a flag the caller passes.
//
// Allow-list rather than deny-list on purpose: a project added later (a second UAT, a new production) is refused by default
// instead of permitted by omission. "Dev and test" are ONE Supabase project (the test environment reads the dev database,
// scripts/lib/env.mjs), so the list holds one ref. A product admin reaches every shelter's console; the sanction Lutan gave
// (2026-12-09) is for dev and test only. UAT fsjagxmxjosauwmxwype and production dbkodyyxxhtygxcxmfcu are refused, as is any ref nobody has seen.
export const PRODUCT_ADMIN_ALLOWED_REFS = ["qxkmhwybjggxvsfxsxbd"];

export function productAdminRefusal(ref) {
  if (typeof ref === "string" && PRODUCT_ADMIN_ALLOWED_REFS.includes(ref)) return null;
  return `refusing --product-admin: project "${ref ?? "(none)"}" is not the dev/test project. A product admin reaches every shelter's console, so this flag only ever runs against ${PRODUCT_ADMIN_ALLOWED_REFS.join(", ")}.`;
}

export function productAdminNote(email, when = new Date()) {
  return `made by scripts/dev-signin.mjs --product-admin at ${when.toISOString()} for ${email} (dev/test throwaway; removed with the login by --remove)`;
}
