import { questions } from "@/content/questions";
import type { Answers } from "./score";

export const TIME_LIMIT = 300;

export type QuizState = { index: number; answers: Answers; startedAt: number | null; done: boolean };

export const initialQuiz: QuizState = { index: 0, answers: questions.map(() => null), startedAt: null, done: false };

export const secondsLeft = (s: QuizState, now: number) =>
  s.startedAt === null ? TIME_LIMIT : Math.min(TIME_LIMIT, Math.max(0, TIME_LIMIT - Math.floor((now - s.startedAt) / 1000)));

/** Ends the test when the time is up; otherwise returns the same state. */
export const expire = (s: QuizState, now: number): QuizState =>
  !s.done && secondsLeft(s, now) === 0 ? { ...s, done: true } : s;

export function answer(s: QuizState, option: number, now: number): QuizState {
  const current = expire(s, now);
  if (current.done) return current;
  const answers = current.answers.map((a, i) => (i === current.index ? option : a));
  const last = current.index === questions.length - 1;
  return { index: last ? current.index : current.index + 1, answers, startedAt: current.startedAt ?? now, done: last };
}

export const goBack = (s: QuizState): QuizState => ({ ...s, index: Math.max(0, s.index - 1) });

/** Only over a question that already has an answer. */
export const goForward = (s: QuizState): QuizState =>
  s.answers[s.index] != null && s.index < questions.length - 1 ? { ...s, index: s.index + 1 } : s;

/** Reads saved progress. Anything unexpected starts a new test. */
export function parseQuiz(raw: string | null, now: number): QuizState {
  try {
    const s = JSON.parse(raw ?? "null") as QuizState | null;
    const valid =
      s && Number.isInteger(s.index) && s.index >= 0 && s.index < questions.length &&
      Array.isArray(s.answers) && s.answers.length === questions.length &&
      s.answers.every((a) => a === null || (Number.isInteger(a) && a >= 0 && a < 4)) &&
      (s.startedAt === null || (Number.isFinite(s.startedAt) && s.startedAt <= now)) && typeof s.done === "boolean";
    return valid ? expire(s, now) : initialQuiz;
  } catch {
    return initialQuiz;
  }
}
