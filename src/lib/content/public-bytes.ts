import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Files that are data, not code: fonts under public/ and the built content under
 * .content/ (scripts/build-content.mjs). Kept out of the program so they do not
 * count against Cloudflare's size limit (#cfsiz t5).
 *
 * On the Worker the ASSETS binding serves them (a binding read does not go
 * through worker/index.mjs, which refuses /_content/ to visitors). On the Pi,
 * `next dev` and in scripts there is no binding and the file is read from disk.
 */
type Assets = { fetch(input: URL): Promise<Response> };

function assets(): Assets | undefined {
  try {
    return (getCloudflareContext().env as { ASSETS?: Assets }).ASSETS;
  } catch {
    return undefined; // not on the Worker
  }
}

async function read(assetPath: string, diskPath: string[]): Promise<Uint8Array> {
  const binding = assets();
  if (binding) {
    const res = await binding.fetch(new URL(assetPath, "https://assets.local"));
    if (!res.ok) throw new Error(`content: ${assetPath} answered ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  // Dynamic imports keep node:fs out of the Worker's path.
  const [{ readFile }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
  return new Uint8Array(await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), ...diskPath)));
}

/** A file under public/, by its address ("/fonts/pdf/x.ttf"). */
export function readPublicBytes(address: string): Promise<Uint8Array> {
  return read(address, ["public", ...address.split("/").filter(Boolean)]);
}

/** A JSON file the build wrote under .content/. */
export async function readContentJson<T>(file: string): Promise<T> {
  const bytes = await read(`/_content/${file}`, [".content", ...file.split("/")]);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}
