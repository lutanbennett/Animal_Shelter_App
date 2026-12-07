// fontkit 2 ships no types. Only what the kennel tag press uses.
declare module "fontkit" {
  export function create(buffer: Uint8Array): import("@/lib/tags/kennel-tag").NameFont;
}
