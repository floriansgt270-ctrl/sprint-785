import { daysBetween } from "./dates";

export const programmeCategories = {
  verbs: "Temps et verbes",
  linkers: "Mots de liaison",
  vocabulary: "Vocabulaire pro",
  forms: "Formes de mots",
  reading: "Lecture",
  listening: "Listening",
} as const;
export type ProgrammeCategory = keyof typeof programmeCategories;
export type Profile = Partial<Record<string, number>>;

type Unit = { id: string; category: string | null; position: number };

/**
 * Mixes the categories, with the weakest first. The free test does not measure
 * Listening (the placement test does), so it then counts as average.
 */
export function orderUnits<T extends Unit>(units: T[], profile: Profile): T[] {
  const byCategory = Map.groupBy(units.toSorted((a, b) => a.position - b.position), (u) => u.category);
  return [...byCategory.entries()]
    .flatMap(([category, list]) => {
      const weakness = profile[category ?? ""] ?? 0.5;
      return list.map((unit, i) => ({ unit, key: (i + 0.5) / list.length / (1 + 2 * weakness) }));
    })
    .sort((a, b) => a.key - b.key || a.unit.position - b.unit.position)
    .map(({ unit }) => unit);
}

export const MAX_PER_DAY = 2;

/** How many sessions a day, and how many fit before the exam. */
export function pace(remaining: number, today: Date, examDate: Date | null) {
  // The day before the exam is kept free.
  const days = examDate ? Math.max(0, daysBetween(today, examDate) - 1) : 30;
  const perDay = Math.min(MAX_PER_DAY, Math.max(1, Math.ceil(remaining / Math.max(1, days))));
  return { days, perDay, reachable: Math.min(remaining, examDate ? days * MAX_PER_DAY : remaining) };
}
