// Run before anything that moves `main` in the shared checkout.
//
//   node scripts/guard-deploy-in-flight.mjs
//
// Exit 0 = no deploy or OpenNext build seen; 1 = one is running, or it cannot tell.
// Read-only: it reports and refuses, and never terminates anything.
// docs/decisions/2026-12-09-deploy-tolerates-a-docs-only-move.md
import { readProcessTable } from "./lib/live-servers.mjs";
import { deployInFlightRefusal } from "./lib/deploy-in-flight.mjs";

const refusal = deployInFlightRefusal(readProcessTable());
if (refusal) {
  console.error(`guard-deploy-in-flight: ${refusal}`);
  process.exitCode = 1;
} else {
  console.log("guard-deploy-in-flight: no deploy or OpenNext build is running.");
}
