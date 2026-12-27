import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";
import { defaultLocale, locales } from "./src/lib/i18n/locales";
import { siteAllowedOrigins } from "./src/lib/site-hosts";
import { MAX_UPLOAD_BODY_BYTES } from "./src/lib/uploads/limits";

function gitSha(): string {
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

// The tsconfig a build type-checks with, by the folder it builds into. Refuses a folder with no
// tsconfig of its own rather than fall back to tsconfig.build.json, which would check .next's types.
function buildTsconfig(distDir: string | undefined): string {
  if (!distDir || distDir === ".next") return "tsconfig.build.json";
  if (distDir === ".next.new") return "tsconfig.next-new.json";
  throw new Error(`NEXT_DIST_DIR=${distDir} has no tsconfig that checks its types; see tsconfig.next-new.json`);
}

// The manual and release notes are written out as data for the build to read, so they are not in the
// program (scripts/build-content.mjs). The id names the folder this build reads.
function buildContent(): string {
  const command = "node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --import ./scripts/test-support/register.mjs scripts/build-content.mjs";
  return execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

const nextConfig: NextConfig = {
  // The Pi deploy builds into .next.new and renames it into place (scripts/pi/deploy-pi.sh), so the
  // folder the service serves is never rewritten under live requests. Unset everywhere else: .next.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  env: {
    // What /api/version answers: the release in package.json and the commit
    // this build was made from, so a caller can ask the serving origin what
    // it runs instead of assuming. Empty sha when git is not there to ask.
    BUILD_VERSION: JSON.parse(readFileSync("package.json", "utf8")).version,
    BUILD_SHA: gitSha(),
    BUILD_CONTENT_ID: buildContent(),
    // The migration files this build was made from, for Settings → System
    // status to compare with the database's schema_migrations
    // (src/lib/status/health.ts). A Worker has no folder to read at
    // runtime, so the list is written in here. Same filter as
    // scripts/lib/migrations.mjs.
    BUILD_MIGRATIONS: readdirSync("supabase/migrations")
      .filter((name) => /^\d{4}_.+\.sql$/.test(name))
      .sort()
      .join(","),
  },

  // `next dev` already listens on 0.0.0.0, but it rejects dev assets/HMR
  // from any Origin other than localhost. Allow the home Wi-Fi subnet so a
  // phone on the same network can load http://<this-machine-ip>:3000 for
  // mobile-first testing without waiting on a Cloudflare deploy. `*` matches
  // exactly one dotted label, so this survives DHCP handing out a new last
  // octet. Ignored in production builds.
  // 127.0.0.1: scripts/drive-reset-link.mjs drives the app there, because Supabase redirects to a loopback IP on any port.
  allowedDevOrigins: ["192.168.1.*", "127.0.0.1"],

  // Every page's <title>, description, canonical and share tags go in
  // <head>, for every reader. Next's default streams them into <body>
  // after the page for any user agent not on its bot list, and Lighthouse
  // 12 (PageSpeed Insights) no longer says "Chrome-Lighthouse", so it read
  // every public page as having no description and scored the site 92
  // (docs/seo-audit-2026-10-14.md, T1). Googlebot renders the page and
  // copes either way; link checkers and other raw-HTML readers do not.
  // The cost is that a response waits for generateMetadata; the public
  // pages' metadata reads the same rows the page reads, and the staff
  // pages' is static, so nothing waits longer than it already did.
  htmlLimitedBots: /.*/,

  // The Pet relocation page went live in 0.8.0 and was then taken off the
  // site (relocation is not a shelter service); its row became the
  // International adoption page (0104). Anyone with the old link lands on
  // the new page rather than a 404. Here rather than a route file: redirects
  // run before proxy.ts, so /relocation needs no place on the public-path
  // lists to work signed out.
  //
  // 0.24: "Vet" left the system (docs/decisions/2026-10-09-clinics-and-doctors.md). Its three pages
  // moved, and bookmarks, printed QR sheets and old links in chat land on the new ones.
  // /th/<page> serves <page> in Thai (#t48xh). The proxy sets x-locale-path: th only for an address
  // thPathRest() accepts (and deletes any the visitor sent), so this rule cannot reach a staff path. It is a
  // config rewrite, with a relative destination, because a NextResponse.rewrite from the proxy carried an
  // absolute URL that Next proxied outward on the Pi and answered 500 (#thpfx, docs/decisions/2026-11-23-thai-prefix-rewrite.md).
  async rewrites() {
    return {
      beforeFiles: [
        // One rule per language but the default, from the list, so a language added there is served at its prefix too.
        ...locales.filter((l) => l !== defaultLocale).map((l) => ({ source: `/${l}/:path*`, has: [{ type: "header" as const, key: "x-locale-path", value: l }], destination: "/:path*" })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  async redirects() {
    return [
      // 2026-11-04: Appeals became Campaigns and Desexing became Sterilisation in the words people read, and the
      // public addresses followed. Both old ones were in the sitemap and may be on a Facebook post, a flyer or a
      // search result (docs/decisions/2026-11-04-appeals-campaigns-rename.md).
      { source: "/appeals", destination: "/campaigns", permanent: true },
      { source: "/appeals/:id", destination: "/campaigns/:id", permanent: true },
      { source: "/services/desexing", destination: "/services/sterilisation", permanent: true },
      { source: "/relocation", destination: "/adopt/international", permanent: true },
      { source: "/vets", destination: "/clinics", permanent: true },
      { source: "/vets/:path*", destination: "/clinics/:path*", permanent: true },
      { source: "/management/vets", destination: "/management/clinics", permanent: true },
      { source: "/management/vets/:path*", destination: "/management/clinics/:path*", permanent: true },
      { source: "/vet-visits/:path*", destination: "/clinic-visits/:path*", permanent: true },
      { source: "/residents/:id/vet-appointments", destination: "/residents/:id/clinic-visits", permanent: true },
    ];
  },

  typescript: {
    // `next build` (and `next typegen`) type-check with tsconfig.build.json,
    // which excludes `.next/dev` — the types a running `next dev` keeps
    // rewriting. Next 16 passes the tsconfig straight to `tsc --project`,
    // so with tsconfig.json a build that reads routes.d.ts / validator.ts
    // mid-write fails with TS1005s in files that aren't ours, and a
    // deploy beside a dev server was a coin toss. NODE_ENV is set by the
    // CLI before this file loads: production for build/typegen,
    // development for dev, which keeps tsconfig.json (the one Next
    // watches, and the one the editor reads with the live dev types).
    // A build into another folder (NEXT_DIST_DIR) must check that folder's types, not the ones in
    // .next, which belong to whatever build is being served: tsconfig.next-new.json says why.
    tsconfigPath:
      process.env.NODE_ENV === "development" ? "tsconfig.json" : buildTsconfig(process.env.NEXT_DIST_DIR),
  },

  images: {
    // No `/_next/image` optimizer on Cloudflare Workers. The OpenNext
    // adapter's stand-in for that route can only serve images from the
    // static-assets binding, so every Drive-backed photo (served by the
    // dynamic /api/photos/[fileId] route) came back 404 through it — and
    // without a Cloudflare Images binding it wouldn't resize anyway.
    // Render plain <img> tags instead: photos hit the proxy directly,
    // which already sets long-lived Cache-Control headers and, on
    // Workers, the edge Cache API (see docs/decisions.md).
    unoptimized: true,
  },
  // Nothing draws social images (next/og), but Next traces its library for every page, so OpenNext put
  // about 2 MiB of it in the Worker (#cfsiz t5). Left out of the trace, OpenNext swaps in a stub that
  // throws. scripts/check-next-og.mjs fails if someone starts using next/og while this line is here.
  outputFileTracingExcludes: { "/*": ["node_modules/next/dist/compiled/@vercel/og/**"] },
  // The deceased-resident archive renders its summary PDF with
  // @react-pdf/renderer, which Next keeps out of its server bundle by
  // default (it is on the built-in serverExternalPackages list), so on a
  // deploy it and its dependencies were resolved by OpenNext's esbuild pass
  // instead — with Node conditions, giving pdfkit's Node build. That build
  // loads its 14 built-in fonts lazily through
  // createRequire(import.meta.url)("#standard-fonts/…"): fine under
  // `next dev`, but a bundled Worker has nothing for that require to
  // resolve against, and the first touch of Helvetica (pdfkit's default
  // font, @react-pdf's fallback family) threw `No such module
  // "#standard-fonts/Helvetica"` — no archive ever completed on Cloudflare,
  // only locally. Bundling the renderer here instead lets the alias below
  // pick pdfkit's browser build, which carries the fonts as static imports
  // (and swaps fs/stream/zlib for fflate and an in-memory Readable — what a
  // Worker wants anyway). The renderer stays on its Node entry, where
  // renderToBuffer lives; only pdfkit and the font store switch. Turbopack
  // aliases are exact-match, so "pdfkit/standard-fonts/*" still resolves
  // through pdfkit's exports map.
  transpilePackages: ["@react-pdf/renderer"],
  // …except the reconciler, which must see the *client* React (it reads
  // React's client internals); bundled into the RSC layer it would get the
  // react-server build and fail. External, Node resolution gives it
  // node_modules/react as before.
  serverExternalPackages: ["@react-pdf/reconciler"],
  turbopack: {
    resolveAlias: {
      // Paths, not package subpaths: pdfkit's exports map does not expose
      // its build files, so "pdfkit/js/…" would fail to resolve and the alias
      // would silently not apply.
      // fontkit's WOFF2 reader and its 450 KiB dictionary: every font the app reads is TTF (#cfsiz t5).
      "brotli/decompress.js": "./src/lib/archive/brotli-stub.ts",
      pdfkit: "./node_modules/pdfkit/js/pdfkit.browser.mjs",
      "@react-pdf/font": "./node_modules/@react-pdf/font/lib/index.browser.js",
      // yoga-layout instantiates its WebAssembly from embedded bytes, which
      // workerd forbids; this loader imports the same binary as a module.
      // See src/lib/archive/yoga/load.ts.
      "yoga-layout/load": "./src/lib/archive/yoga/load.ts",
    },
  },
  experimental: {
    // Next.js dev mode caches fetch() responses across HMR refreshes by
    // default — even for requests to Route Handlers made repeatedly via
    // client-side XHR/fetch without a navigation in between, which is
    // exactly the resident-lookup query the photo upload route makes on
    // every call. That produced stale reads of residents.drive_folder_id,
    // making every upload think no Drive folder existed yet. See
    // node_modules/next/dist/docs/.../serverComponentsHmrCache.md.
    serverComponentsHmrCache: false,
    // Uploads. A Server Action's body defaults to 1 MB, enforced before the
    // action runs, so a 1–15 MB Website photo or Shelter Friend logo failed
    // as an unreadable framework error instead of reaching the action's own
    // checks. proxy.ts clones request bodies up to 10 MB by default and
    // truncates the rest — the same problem for the upload routes. Both
    // follow the app's one limit (src/lib/uploads/limits.ts).
    serverActions: {
      bodySizeLimit: MAX_UPLOAD_BODY_BYTES,
      // Production is rendered by the Pi (ORIGIN_HOST),
      // reached through cloudflared — which sets `x-forwarded-host` to its
      // own ingress hostname, overwriting the public host the Worker put
      // there (worker/index.mjs). Next compares the browser's `Origin`
      // against that header, so from 2026-09-30 every action on
      // the site was aborted: "`x-forwarded-host` ... (the Pi's ingress host)
      // does not match `origin` ... (the www host)". Not only sign-in —
      // every one of the app's "use server" files. cloudflared's
      // httpHostHeader rewrites `Host` alone, which is why that is not enough.
      // These are the hosts in the visitor's address bar (APP_HOST and PUBLIC_HOST, src/lib/site-hosts.ts), which is what the
      // docs say to list; the apex needs its own entry because `*` matches
      // exactly one label and never the bare name.
      allowedOrigins: siteAllowedOrigins(),
    },
    proxyClientMaxBodySize: MAX_UPLOAD_BODY_BYTES,
  },
};

export default nextConfig;
