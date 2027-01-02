/**
 * The Cache-Control for a photo only its viewer may see (#phstd t4). `private`, so no shared cache (Cloudflare,
 * a proxy) may keep it; 5 minutes, so going back to a page does not download it again. Lutan agreed on
 * 2027-01-02, knowing that on a shared computer a photo may stay in the browser for up to 5 minutes after
 * someone signs out (docs/decisions/2027-01-02-private-photos-cached-five-minutes.md). Never add `public` or
 * `s-maxage` here: cache-headers.test.mjs refuses it.
 */
export const PRIVATE_PHOTO_CACHE = "private, max-age=300";
