import { categories, questions, type Category } from "@/content/questions";
import type { Answers } from "./score";

export type CategoryResult = { category: Category; right: number; wrong: number; missed: number };
export type Week = { title: string; text: string };

const errorRate = (r: CategoryResult) => (r.right + r.wrong ? r.wrong / (r.right + r.wrong) : 0);

/** Results per category, weakest first. Unanswered questions are not errors. */
export function categoryResults(answers: Answers): CategoryResult[] {
  const results = (Object.keys(categories) as Category[]).map((category) => {
    const result = { category, right: 0, wrong: 0, missed: 0 };
    questions.forEach((q, i) => {
      if (q.category !== category) return;
      const answer = answers[i] ?? null;
      result[answer === null ? "missed" : answer === q.answer ? "right" : "wrong"]++;
    });
    return result;
  });
  return results.sort((a, b) => errorRate(b) - errorRate(a) || a.right - b.right);
}

/** Four weeks, starting with real weak points. Never invents one when none stands out. */
export function buildPlan(results: CategoryResult[]): Week[] {
  const weak = results.filter((r) => r.wrong > 0);
  const allEqual = weak.length === results.length && weak.every((r) => errorRate(r) === errorRate(weak[0]!));
  const consolidate = { title: "Consolidation", text: "Des questions plus difficiles, dans toutes les catégories." };

  let first: Week, second: Week;
  if (allEqual) {
    first = { title: "Les bases", text: "Aucun point ne ressort : on commence par la grammaire et les mots de liaison." };
    second = { title: "Vocabulaire et lecture", text: "Les mots du travail, puis la lecture de documents courts." };
  } else {
    const week = (r: CategoryResult | undefined, label: string): Week =>
      r ? { title: categories[r.category].name, text: `${label} : ${categories[r.category].detail}.` } : consolidate;
    first = week(weak[0], "Priorité");
    second = weak.length ? week(weak[1], "Ensuite") : { title: "Lecture longue", text: "Des documents plus longs, avec le chrono." };
  }
  return [
    first,
    second,
    { title: "Listening", text: "Dialogues, annonces et accents, que ce mini-test ne mesure pas." },
    { title: "Rythme du test", text: "Gestion du temps et retour sur tes erreurs avant le jour J." },
  ];
}

/** Error rate per category, sent with the order so that the programme starts with the weak points. */
export const quizProfile = (answers: Answers): Partial<Record<Category, number>> =>
  Object.fromEntries(categoryResults(answers).filter((r) => r.right + r.wrong > 0).map((r) => [r.category, errorRate(r)]));
