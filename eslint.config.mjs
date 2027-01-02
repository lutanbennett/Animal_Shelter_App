import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import noRawErrorMessage from "./eslint-rules/no-raw-error-message.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cloudflare adapter output — bundled Worker code, hundreds of MB.
    // Linting it runs Node out of heap.
    ".open-next/**",
    ".wrangler/**",
    // Leftover app-cut worktrees hold .next/.open-next output; linting it ran Node out of heap.
    ".claude/**",
    "cloudflare-env.d.ts",
  ]),
  {
    rules: {
      // Photos are rendered as plain <img> on purpose: next.config.ts sets
      // images.unoptimized (no /_next/image optimizer on Cloudflare
      // Workers, and the Drive photo proxy can't go through it anyway), so
      // <Image> would emit the same <img> and the rule's advice is moot.
      // See the "Photo image proxy" entry in docs/decisions.md.
      "@next/next/no-img-element": "off",
    },
  },
  {
    // The service-role client bypasses RLS. Only these files may import it;
    // each guards its own callers (permission check, admin check or bearer
    // key). Allow-list, not a pattern: a new importer is a decision.
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/app/account/password/actions.ts",
      "src/app/admin/recent-changes/page.tsx",
      "src/app/admin/security/actions.ts",
      "src/lib/platform/create-login.ts",
      "src/app/admin/security/page.tsx",
      "src/app/admin/security/role-options.ts",
      "src/app/admin/security/verify/actions.ts",
      "src/app/admin/who-does-what/page.tsx",
      "src/app/admin/who-does-what/details/page.tsx",
      "src/app/admin/who-does-what/features/page.tsx",
      "src/app/admin/who-does-what/roles.ts",
      // Setup steps (#onbwz): done/not-done for the acting shelter, called behind the page guard or perms.isAdmin.
      "src/lib/onboarding/facts.ts",
      "src/lib/home/roles.ts",
      "src/lib/merch/checkout.ts",
      "src/lib/merch/supplier-email.ts",
      // #omail t2: a number and a time; no address, no content.
      "src/lib/mail-quota.ts",
      "src/lib/menu/show-menu.ts",
      "src/lib/auth/held-roles.ts",
      "src/lib/facility-map/plan-store.ts",
      "src/lib/animal-reports/photo-store.ts",
      "src/lib/animal-reports/photo-retention.ts",
      "src/lib/uploads/staged-sweep.ts",
      // #dlnkc: called only from the bearer-guarded cron route /api/drive-links/check.
      "src/lib/drive-links/run.ts",
      // #stpie: called only from the bearer-guarded cron route /api/storage/recount.
      "src/lib/storage/recount.ts",
      // #stkjb t7: called only from the bearer-guarded route /api/storage/monthly, on the Pi.
      "src/lib/storage/monthly.ts",
      "src/app/api/bills/email/route.ts",
      // #emhld t6: called only by /api/bills/new, after its card check and the login's own inbox insert.
      "src/lib/holding/app-holding.ts",
      "src/app/api/medical/email/route.ts",
      "src/lib/status/access-requests.ts",
      "src/lib/clinics/calendar-sync.ts",
      "src/lib/clinics/calendar-poll.ts",
      "src/lib/clinics/calendar-import.ts",
      "src/lib/status/alerts.ts",
      "src/lib/shelter-settings.ts",
      "src/lib/storage/file-sizes.ts",
      "src/lib/google/shelter-drive-credentials.ts",
      "src/lib/google/shelter-calendar-credentials.ts",
      "src/lib/google/shelter-drive-tokens.ts",
      "src/lib/holding/daily-notice.ts",
      "src/app/api/health/snapshot/route.ts",
      "src/lib/holding/drain-sweep.ts",
      "src/lib/auth/join-requests.ts",
      "src/app/access-requested/actions.ts",
      "src/lib/google/shelter-google-connect.ts",
      "src/lib/google/shelter-connection-dates.ts",
      "src/lib/auth/shelter-sign-in-providers.ts",
      "src/lib/tags/shelter-addresses.ts",
      "src/lib/status/health.ts",
      "src/lib/status/usage.ts",
      "src/app/api/residents/*/videos/start/route.ts",
      "src/app/api/residents/*/videos/finish/route.ts",
      "src/app/api/origins/*/videos/start/route.ts",
      "src/app/api/origins/*/videos/finish/route.ts",
      "src/app/api/projects/*/videos/start/route.ts",
      "src/app/api/projects/*/videos/finish/route.ts",
      "src/app/api/reels/start/route.ts",
      "src/app/api/reels/finish/route.ts",
      "src/app/platform/enquire/actions.ts",
      "src/lib/shelter-export-store.ts",
      "src/lib/adopter/scope.ts",
      "src/lib/adopter/invite.ts",
      "src/app/adopter-update/actions.ts",
      "src/app/adopter-update/page.tsx",
      "src/lib/adopter/media.ts",
      "src/app/adopter-update/media/photo/route.ts",
      "src/app/adopter-update/media/video/start/route.ts",
      "src/app/adopter-update/media/video/finish/route.ts",
      "src/lib/auth/sign-in-link.ts",
      "src/lib/auth/handoff.ts",
      // #adupd: the anonymous update form. Both guard their own callers (honeypot, per-caller throttle, length and
      // format caps, file-signature check, and a submission id that is only accepted while the row is young and still
      // waiting) and neither can reach an animal record: that needs the staff attach action and its card.
      "src/app/adopt/update/actions.ts",
      "src/app/adopt/update/photo/route.ts",
      "src/app/api/auth/send-email/route.ts",
      // #trial: mints a session for the one demo guest login, only on the shelter keyed `demo` (it checks both itself).
      "src/lib/auth/demo-guest.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message: "Import Link from @/components/Link (background prefetch is off by default there).",
            },
            {
              name: "@/lib/supabase/admin",
              message:
                "The service-role client bypasses RLS. Add this file to the allow-list in eslint.config.mjs only if it guards its own callers.",
            },
          ],
        },
      ],
    },
  },
  {
    // #crshd t6 (CR-07): no raw database error text reaches a person.
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/**/*.test.{ts,tsx}",
      // Not database text, or a diagnostics page whose job is the detail: the Admin status checks, Google and
      // Cloudflare API errors, and cron results no person is shown.
      "src/app/admin/status/checks.ts",
      "src/lib/status/**",
      "src/lib/google/**",
      "src/lib/clinics/calendar-sync.ts",
      "src/lib/platform/worker-domains.ts",
      "src/lib/drive-links/run.ts",
      "src/lib/storage/monthly.ts",
      "src/lib/animal-reports/photo-retention.ts",
      "src/lib/uploads/staged-sweep.ts",
    ],
    plugins: { local: { rules: { "no-raw-error-message": noRawErrorMessage } } },
    rules: { "local/no-raw-error-message": "error" },
  },
  {
    // Plain .mjs is outside TypeScript, so nothing else notices a name that
    // was never created (#2810 read an undefined list in worker/index.mjs and
    // every gate passed). The Node and browser/Worker globals come from
    // eslint-config-next; a Worker-only one such as HTMLRewriter would need
    // declaring here.
    files: ["worker/**/*.mjs", "logo-worker/**/*.mjs", "scripts/**/*.mjs"],
    rules: { "no-undef": "error" },
  },
  {
    // CommonJS by definition (Node `-r` preload scripts); `require` is the
    // only import there is. Without this, `npm run lint` — and CI — fail on
    // scripts/win-junction-symlinks.cjs.
    files: ["**/*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
