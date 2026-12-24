import { questions } from "@/content/questions";

export type Answers = (number | null)[];

export const MAX_SCORE = 495;
export const B1 = 275;
export const B2 = 385;

const toFive = (x: number) => Math.round(x / 5) * 5;

/** Home-made estimate, not calibrated: always show the "indicative" notice with it. */
export function estimateReading(answers: Answers) {
  const max = questions.reduce((sum, q) => sum + q.difficulty, 0);
  const points = questions.reduce((sum, q, i) => sum + (answers[i] === q.answer ? q.difficulty : 0), 0);
  const middle = 60 + (points / max) * 400;
  return { low: toFive(Math.max(5, middle - 45)), high: toFive(Math.min(MAX_SCORE, middle + 45)) };
}

export function levelMessage({ low, high }: { low: number; high: number }) {
  if (low >= B2) return "Tu sembles déjà au niveau B2 en Reading. Il faut le confirmer sur un test complet.";
  if (high >= B2) return "Le niveau B2 est à ta portée.";
  if (high >= B1) return "Tu tournes autour du niveau B1. Commence par tes points faibles.";
  return "Il faut reprendre les bases, dans le bon ordre.";
}
