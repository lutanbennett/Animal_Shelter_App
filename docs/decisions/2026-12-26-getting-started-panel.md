# Getting started panel on the admin home (#wlcme t1)

`src/app/home/AdminHome.tsx` draws a box with "N of M essential steps done", the next step (a link) and a link to `/admin/setup`.
It is built from `setupSteps()`, `nextStep()` and `loadSetupFacts()` in `src/lib/onboarding/`, so there is no second list of steps,
and nothing is stored: progress is worked out on each load.

- **"Essential" is the `required: true` flag in `STEPS`** (`src/lib/onboarding/steps.ts`), the same set the setup page counts.
- **It disappears** when every essential step is done. The full list stays in Settings.
- **The link is drawn through the step list**, which already drops steps the login cannot open (`mayOpenStep`), so the box is safe if reused.
- Strings reuse `admin.setup` (progress, Next, step titles); two new ones in `appHome` (English, Thai). No Lao key was needed.
