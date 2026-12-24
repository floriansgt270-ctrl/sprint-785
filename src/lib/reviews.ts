import { addDays } from "./dates";

/** Days before a missed question comes back, at each step. */
export const INTERVALS = [1, 3, 7, 14];
export const MAX_REVIEWS = 8;

type Item = { step: number };
export type NextReview = { step: number; dueOn: Date } | "learned" | "none";

/** What happens to a question after an answer. `item` is null when it was not under review. */
export function nextReview(item: Item | null, correct: boolean, today: Date): NextReview {
  if (!correct) return { step: 0, dueOn: addDays(today, INTERVALS[0]!) };
  if (!item) return "none";
  const step = item.step + 1;
  return step < INTERVALS.length ? { step, dueOn: addDays(today, INTERVALS[step]!) } : "learned";
}
