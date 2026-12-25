// Replaces src/lib/api.ts in the static preview: nothing leaves the browser.
import type { Correction, PlayerQuestion } from "../src/lib/player-types";
import type { AnswerPayload, ExamPayload } from "../src/lib/validation";
import { examPhase, isListening, type ExamTimes, type Phase } from "../src/lib/exam";
import { parisDay } from "../src/lib/dates";
import { MAX_REVIEWS, nextReview } from "../src/lib/reviews";
import images from "virtual:images";
import content from "virtual:content";

export const sendEvent = () => {};
export const sendLead = async () => true;
export const startCheckout = async () => 409;
export const leadDone = "Aperçu : ton email n'a pas été enregistré. Sur le vrai site, il le sera ici.";
export const pageHref = (slug: string) => `#${slug || "accueil"}`;
export const imageSrc = (name: string) => images[name]!;

type Run = { id: string; moduleId: string | null; ids: string[]; answers: Record<string, number>; completedAt: number | null };
type Exam = { answers: Record<string, number>; listeningStartedAt: number; listeningEndedAt: number | null; readingStartedAt: number | null; finishedAt: number | null };
type Store = { runs: Run[]; reviews: Record<string, { step: number; dueOn: number }>; exams: Record<string, Exam> };

const KEY = "preview-programme";
let store: Store = { runs: [], reviews: {}, exams: {} };
try {
  store = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? store;
} catch {}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {}
}
const listeners = new Set<() => void>();
export const onReload = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f); };
export const reloadPage = () => { scrollTo(0, 0); listeners.forEach((f) => f()); };

// The preview has no choice of level: it shows the intermediate one.
export const modules = content.filter((m) => m.level === 2);
export { store };
export const moduleOf = (id: string) => modules.find((m) => m.id === id);
const all = new Map(modules.flatMap((m) => m.questions.map((q) => [q.id, { q, m }] as const)));

export const toPlayer = (id: string, moduleId: string | null): PlayerQuestion => {
  const { q, m } = all.get(id)!;
  const s = q.stimulus ? m.stimuli[q.stimulus]! : null;
  return { id, part: q.part, text: q.text, options: q.options, spoken: q.spoken, slow: false, image: q.image, audioUrl: null, review: m.id !== moduleId,
    stimulus: s && { id: `${m.id}-${q.stimulus}`, kind: s.kind, text: s.text, audioUrl: null } };
};
export const corrections = (id: string): Correction[] =>
  moduleOf(id)!.questions.map((q) => ({ ...toPlayer(q.id, id), choice: store.exams[id]?.answers[q.id] ?? null, answer: q.answer, explanation: q.explanation }));
export const examRight = (id: string, listening: boolean) => corrections(id).filter((c) => isListening(c.part) === listening && c.choice === c.answer).length;

const today = () => parisDay(new Date());
export const due = () => Object.entries(store.reviews).filter(([, r]) => r.dueOn <= today().getTime()).map(([id]) => id);

export function openRun(moduleId: string | null) {
  const open = store.runs.find((r) => r.moduleId === moduleId && !r.completedAt);
  if (open) return open;
  const fresh = moduleId ? moduleOf(moduleId)!.questions.map((q) => q.id) : [];
  const ids = [...new Set([...due().slice(0, MAX_REVIEWS), ...fresh])];
  if (!ids.length) return null;
  const run: Run = { id: String(store.runs.length), moduleId, ids, answers: {}, completedAt: null };
  store.runs.push(run);
  save();
  return run;
}
export const answered = (run: Run) => Object.fromEntries(Object.entries(run.answers).map(([id, choice]) => [id, choice === all.get(id)!.q.answer]));

export async function sendAnswer({ runId, questionId, choice }: AnswerPayload) {
  const run = store.runs.find((r) => r.id === runId)!;
  const { q } = all.get(questionId)!;
  const correct = choice === q.answer;
  run.answers[questionId] = choice;
  const next = nextReview(store.reviews[questionId] ?? null, correct, today());
  if (next === "learned") delete store.reviews[questionId];
  else if (next !== "none") store.reviews[questionId] = { step: next.step, dueOn: next.dueOn.getTime() };
  if (Object.keys(run.answers).length >= run.ids.length) run.completedAt = Date.now();
  save();
  return { choice, correct, answer: q.answer, explanation: q.explanation };
}

export type ExamState = { phase: Phase; endsAt: number | null; now: number };
const date = (t: number | null) => (t === null ? null : new Date(t));
export function examState(id: string): ExamState {
  const e = store.exams[id]!;
  const times: ExamTimes = { listeningStartedAt: new Date(e.listeningStartedAt), listeningEndedAt: date(e.listeningEndedAt), readingStartedAt: date(e.readingStartedAt), finishedAt: date(e.finishedAt) };
  return { ...examPhase(times, new Date()), now: Date.now() };
}
export function startExam(id: string) {
  store.exams[id] = { answers: {}, listeningStartedAt: Date.now(), listeningEndedAt: null, readingStartedAt: null, finishedAt: null };
  save();
  reloadPage();
}
export async function sendExam(input: ExamPayload): Promise<ExamState | number> {
  const e = store.exams[input.attemptId]!;
  const { phase } = examState(input.attemptId);
  if (input.action === "answer") {
    if (phase !== "listening" && phase !== "reading") return 409;
    e.answers[input.questionId] = input.choice;
  } else if (input.action === "endListening" && phase === "listening") e.listeningEndedAt = Date.now();
  else if (input.action === "startReading" && phase === "break") e.readingStartedAt = Date.now();
  else if (input.action === "finish" && phase === "reading") e.finishedAt = Date.now();
  save();
  return examState(input.attemptId);
}
