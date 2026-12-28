import Link from "@/components/Link";
import { hasTwoStep, stepUpHref } from "@/lib/auth/two-step";
import { getT } from "@/lib/i18n/get-t";
import { requireAdminUser } from "@/lib/auth/require-admin";
import { loadPermissions } from "@/lib/permissions/load";
import { CARDS } from "@/lib/permissions/cards";
import { needsApprover } from "@/lib/permissions/approvers";
import { includedBy } from "@/lib/permissions/card-grants";
import { PROPOSED_ROLES } from "@/lib/onboarding/default-roles";
import { loadProposalGrants, loadSetupFacts } from "@/lib/onboarding/facts";
import { nextStep, setupSteps, type StepGroup } from "@/lib/onboarding/steps";
import { WelcomeVideo } from "@/components/WelcomeVideo";
import { GoogleConnect } from "../GoogleConnect";
import { DefaultRoles } from "./DefaultRoles";

const GROUPS: StepGroup[] = ["team", "connections", "facility", "animals", "medical", "daily", "public"];

/**
 * Settings → Set up your shelter (#onbwz): every step, which are done, and what to do next. Progress is derived on each
 * load and stored nowhere. docs/decisions/2026-12-08-onboarding-wizard.md
 *
 * Admin only (#stadm); it lists only the steps this login may open. The one thing it writes, the
 * starting roles, goes through Who does what's own actions and is drawn only for a login they accept (Admin, at the
 * authenticator-app step).
 */
export default async function SetupPage() {
  await requireAdminUser();
  const perms = await loadPermissions();
  const { t } = await getT();
  const s = t.admin.setup;
  const steps = setupSteps(await loadSetupFacts(), perms);
  const next = nextStep(steps);
  const required = steps.filter((x) => x.required);
  const doneCount = required.filter((x) => x.state === "done").length;

  const cardsStep = steps.find((x) => x.key === "cards");
  const canGive = !!perms?.isAdmin && (await hasTwoStep());
  const grants = cardsStep && canGive ? await loadProposalGrants() : null;
  const proposal = grants
    ? PROPOSED_ROLES.map((r) => ({
        id: r.id,
        name: r.name,
        // The proposal ships a Thai suggestion; any other listed language starts empty.
        nameLabels: { th: r.nameTh },
        cards: r.cards.map((k) => ({
          key: k,
          label: CARDS[k].label(t),
          description: t.admin.whoDoesWhat.cardsView.description[k],
          includes: includedBy(grants, k).map((x) => CARDS[x].label(t)).join(", "),
          needsApprover: needsApprover(k),
          approves: k === "approve_photos",
        })),
      }))
    : [];

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{s.title}</h1>
        <p className="text-sm text-muted">{s.subtitle}</p>
        <p className="text-sm font-medium text-foreground">{s.progress(doneCount, required.length)}</p>
        <p className="text-xs text-muted">{s.setByUs}</p>
      </div>

      <WelcomeVideo />

      {GROUPS.map((group) => {
        const rows = steps.filter((x) => x.group === group);
        if (rows.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`setup-${group}`} className="flex flex-col gap-2">
            <h2 id={`setup-${group}`} className="text-lg font-semibold text-foreground">{s.groups[group]}</h2>
            <ol className="flex flex-col gap-2">
              {rows.map((step) => {
                const words = s.steps[step.key];
                const blocker = step.waitingFor[0];
                return (
                  <li
                    key={step.key}
                    data-step={step.key}
                    data-state={step.state}
                    className={`flex flex-col gap-2 rounded-lg border bg-surface p-3 ${step.key === next ? "border-2 border-primary" : "border-border"}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">
                        {step.state === "done" ? "✓ " : step.key === next ? `→ ${s.next}: ` : "○ "}
                        {words.title}
                      </h3>
                      <span className="text-xs text-muted">
                        {step.state === "done" ? s.state.done : step.state === "default" ? s.state.default : step.required ? s.state.todo : s.state.optional}
                      </span>
                    </div>
                    <p className="text-sm text-muted">{words.why}</p>

                    {/* Each control asks its own prerequisite, never its place in the list. */}
                    {blocker && step.state !== "done" ? (
                      <p className="text-sm text-foreground">{s.first(s.steps[blocker].title)}</p>
                    ) : step.key === "drive" || step.key === "calendar" ? (
                      <Link href="/admin" className="self-start text-sm font-medium text-primary underline">{s.openSettings}</Link>
                    ) : (
                      <Link href={step.href} className="self-start text-sm font-medium text-primary underline">{s.open(words.title)}</Link>
                    )}

                    {!(blocker && step.state !== "done") && step.importHref && (
                      <Link href={step.importHref} className="self-start text-sm font-medium text-primary underline">{s.import.uploadInstead}</Link>
                    )}
                    {!(blocker && step.state !== "done") && step.alsoHref && (
                      <Link href={step.alsoHref} className="self-start text-sm font-medium text-primary underline">{s.import.typeInstead}</Link>
                    )}

                    {step.key === "cards" && canGive && (
                      <DefaultRoles roles={proposal} labels={s.proposal} done={step.state === "done"} />
                    )}
                    {step.key === "cards" && !canGive && step.state !== "done" && (
                      <p className="text-sm text-foreground">
                        {s.verify} <Link href={stepUpHref("/admin/setup")} className="font-medium text-primary underline">{s.verifyLink}</Link>
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
            {group === "connections" && <GoogleConnect canConnect={perms?.isAdmin === true} />}
          </section>
        );
      })}
    </main>
  );
}
