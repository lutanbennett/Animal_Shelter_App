// The four calls scripts/backup.mjs needs from Cloudflare R2, over its S3 API, signed here (AWS
// Signature v4) so the backup gains no dependency. Path-style: <endpoint>/<bucket>/<key>.
// docs/decisions/2026-12-18-backups-to-r2.md

import { createHash, createHmac } from "node:crypto";

export const R2_KEYS = ["BACKUP_R2_ENDPOINT", "BACKUP_R2_BUCKET", "BACKUP_R2_ACCESS_KEY_ID", "BACKUP_R2_SECRET_ACCESS_KEY"];

/** All four set: the config. None set: null. Some set: throws, so a half-filled file is never a silent skip. */
export function r2Config(env) {
  const values = R2_KEYS.map((k) => env[k]?.trim());
  if (values.every((v) => !v)) return null;
  const missing = R2_KEYS.filter((_, i) => !values[i]);
  if (missing.length) throw new Error(`Cloudflare R2 is half set up: ${missing.join(", ")} missing. Set all four BACKUP_R2_* or none.`);
  const [endpoint, bucket, accessKeyId, secretAccessKey] = values;
  const url = new URL(endpoint); // throws on a bare account id
  if (url.protocol !== "https:" || url.pathname !== "/") throw new Error("BACKUP_R2_ENDPOINT must be https://<account id>.r2.cloudflarestorage.com with nothing after it.");
  return { endpoint: url.origin, bucket, accessKeyId, secretAccessKey };
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
// RFC 3986, as S3 signs it: encodeURIComponent leaves !'()* bare.
const encode = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** The headers to send, Authorization included. Pure; `now` and `region` are there for the published test vector. */
export function signRequest({ method, url, headers = {}, body = "", accessKeyId, secretAccessKey, region = "auto", now = new Date() }) {
  const u = new URL(url);
  const amzDate = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const all = { host: u.host, "x-amz-content-sha256": sha256(body), "x-amz-date": amzDate };
  for (const [k, v] of Object.entries(headers)) all[k.toLowerCase()] = String(v).trim();
  const names = Object.keys(all).sort();
  const query = [...u.searchParams]
    .map(([k, v]) => `${encode(k)}=${encode(v)}`)
    .sort()
    .join("&");
  const canonical = [method, u.pathname, query, ...names.map((n) => `${n}:${all[n]}`), "", names.join(";"), all["x-amz-content-sha256"]].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const key = [day, region, "s3", "aws4_request"].reduce((k, part) => hmac(k, part), `AWS4${secretAccessKey}`);
  const signature = createHmac("sha256", key).update(toSign).digest("hex");
  delete all.host; // fetch sets it
  return { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` };
}

async function call(config, method, key, { query = {}, body } = {}) {
  const url = new URL(`${config.endpoint}/${encode(config.bucket)}${key ? `/${key.split("/").map(encode).join("/")}` : ""}`);
  // Built with encode() so what is sent is byte for byte what was signed.
  url.search = Object.entries(query).map(([k, v]) => `${encode(k)}=${encode(v)}`).join("&");
  const headers = signRequest({ method, url, body: body ?? "", accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey });
  const res = await fetch(url, { method, headers, body });
  if (!res.ok) {
    const text = method === "HEAD" ? "" : (await res.text()).slice(0, 300);
    throw new Error(`R2 ${method} ${key || "(list)"}: HTTP ${res.status} ${text}`.trim());
  }
  return res;
}

export async function r2Put(config, key, body) {
  await call(config, "PUT", key, { body });
}

export async function r2Size(config, key) {
  return Number((await call(config, "HEAD", key)).headers.get("content-length"));
}

export async function r2Get(config, key) {
  return Buffer.from(await (await call(config, "GET", key)).arrayBuffer());
}

export async function r2Delete(config, key) {
  await call(config, "DELETE", key);
}

/** One page of a ListObjectsV2 reply. Our keys are plain ascii, so no XML library. */
export function parseList(xml) {
  const tag = (s, name) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(s)?.[1];
  const objects = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, c]) => ({ key: tag(c, "Key"), size: Number(tag(c, "Size")) }));
  return { objects, next: tag(xml, "IsTruncated") === "true" ? tag(xml, "NextContinuationToken") : null };
}

/** Every object under a prefix. */
export async function r2List(config, prefix) {
  const objects = [];
  let token = null;
  do {
    const query = { "list-type": "2", prefix, ...(token ? { "continuation-token": token } : {}) };
    const page = parseList(await (await call(config, "GET", "", { query })).text());
    objects.push(...page.objects);
    token = page.next;
  } while (token);
  return objects;
}
