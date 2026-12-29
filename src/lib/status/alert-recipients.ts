/**
 * #almut: who gets system alert mail. Each Admin (and each product administrator) has a switch, "Gets system alerts by
 * email", on unless turned off. It decides who is mailed and nothing else: it is not a permission and changes no access.
 */
export type AlertPerson = { userId: string; email: string | null; name: string | null; gets: boolean };

/** The people a mail would actually go to: switched on and holding an address. */
export const mailable = (people: AlertPerson[]) => people.filter((p) => p.gets && !!p.email);

/** Would turning this person off leave a list with somebody on it mailing nobody? */
export function wouldLeaveNobody(people: AlertPerson[], userId: string): boolean {
  const before = mailable(people);
  return before.length > 0 && before.every((p) => p.userId === userId);
}
