/** The footer of an admin calendar notice. Imports nothing, so a test can prove the default shelter's text is unchanged. */
export const calendarNoticeFooter = (env: string, shortName: string, origin: string) =>
  `It is a change made in the shelter calendar, picked up by the ${env} ${shortName} system (${origin}). If this was a mistake, open the visit and set it back to scheduled.`;

/** The cancelled-visit notice's line, naming the shelter whose calendar it was (#g5z6q). */
export const cancelledVisitLine = (what: string, shortName: string) => `${what} was cancelled in your calendar; it is cancelled in ${shortName} too.`;
