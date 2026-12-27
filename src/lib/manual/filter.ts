import type { Manual } from "./types";

/** The manual page's filter wording. Functions, so it cannot travel in the built JSON (scripts/build-content.mjs). */
export const manualFilter: Manual["filter"] = {
  showingMine: (count) => `Showing the ${count} topics for the cards you hold.`,
  showEverything: "Show everything",
  findHint:
    "The rest are tucked away, not gone: Show everything lists them, greyed, to answer \"can I do this?\".",
  showingEverything: "Showing everything. Topics for cards you do not hold are greyed.",
  showOnlyMine: "Show only my cards' topics",
  notYours: "Not part of a card you hold",
  unassigned: "Not yet assigned to a card, so it is shown to everyone.",
  you: "You",
};
