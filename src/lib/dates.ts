const DAY = 24 * 3600_000;

/** Calendar day in Paris, as midnight UTC: the form used by date-only columns. */
export const parisDay = (now: Date) => new Date(now.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
export const addDays = (day: Date, n: number) => new Date(day.getTime() + n * DAY);
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY);
export const frenchDate = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" });

/** Same day two months later, or the last day of a shorter month. */
export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
}
