import type { Profile } from "./schedule";

export const levels = {
  1: { name: "Les bases", detail: "Pour moins de 550 points environ : temps simples, phrases courtes, vocabulaire courant." },
  2: { name: "Intermédiaire", detail: "De 550 à 780 points environ : grammaire du test, documents et conversations de bureau." },
  3: { name: "Avancé", detail: "À partir de 785 points environ : pièges difficiles, textes longs, écoute rapide." },
} as const;
export type Level = keyof typeof levels;
export const LEVELS = [1, 2, 3] as const satisfies Level[];
export const DEFAULT_LEVEL: Level = 2;
export const isLevel = (n: unknown): n is Level => LEVELS.includes(n as Level);

type Answer = { difficulty: number; category: string; correct: boolean };

/** Share of right answers among some of them; 0 when there is none. */
const rate = (list: Answer[]) => (list.length ? list.filter((a) => a.correct).length / list.length : 0);

/**
 * The placement test asks as many questions of each difficulty. A level is skipped with three
 * right answers in four; the hardest questions ask for half, because they are above the level aimed at.
 */
export function placementLevel(answers: Answer[]): Level {
  const at = (difficulty: number) => rate(answers.filter((a) => a.difficulty === difficulty));
  if (at(1) < 0.75) return 1;
  return at(2) >= 0.75 && at(3) >= 0.5 ? 3 : 2;
}

/** Error rate per category, to start with the weak points. */
export const placementProfile = (answers: Answer[]): Profile =>
  Object.fromEntries([...Map.groupBy(answers, (a) => a.category)].map(([category, list]) => [category, 1 - rate(list)]));

export const PASS = 0.8;
export const passed = (right: number, total: number) => total > 0 && right / total >= PASS;

/** Each question of the end-of-level test is named after the session it checks: "check-2-verbs-1". */
export const checkedUnit = (questionId: string) => questionId.replace(/^check-\d+-/, "");
