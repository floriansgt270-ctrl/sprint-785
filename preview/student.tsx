import { Dashboard, type DashboardData } from "../src/components/student/Dashboard";
import { ExamResult } from "../src/components/student/ExamResult";
import { ExamRunner } from "../src/components/student/ExamRunner";
import { Player } from "../src/components/student/Player";
import { Shell } from "../src/components/student/Shell";
import { addDays, addMonths, frenchDate, parisDay } from "../src/lib/dates";
import { estimateSection } from "../src/lib/exam";
import { quizProfile } from "../src/lib/plan";
import { orderUnits, pace } from "../src/lib/schedule";
import { quizStore } from "../src/components/quiz-store";
import { answered, corrections, due, examRight, examState, moduleOf, modules, openRun, startExam, store, toPlayer } from "./api";

function data(): DashboardData {
  const today = parisDay(new Date());
  const quiz = quizStore.get();
  const units = orderUnits(modules.filter((m) => m.kind === "unit"), quiz.done ? quizProfile(quiz.answers) : {});
  const runs = store.runs;
  const done = (id: string) => runs.some((r) => r.moduleId === id && r.completedAt);
  const answers = runs.flatMap((r) => Object.entries(answered(r)));
  const category = new Map(modules.flatMap((m) => m.questions.map((q) => [q.id, m.category] as const)));
  const stats = Map.groupBy(answers, ([id]) => category.get(id)!);
  const days = new Set(runs.filter((r) => r.completedAt).map((r) => parisDay(new Date(r.completedAt!)).getTime()));
  let streak = 0;
  for (let d = days.has(today.getTime()) ? today : addDays(today, -1); days.has(d.getTime()); d = addDays(d, -1)) streak++;
  const doneToday = runs.filter((r) => r.moduleId && r.completedAt && parisDay(new Date(r.completedAt)).getTime() === today.getTime()).length;
  return {
    level: null, checkReady: false,
    units: units.map((u) => ({ id: u.id, title: u.title, category: u.category, done: done(u.id), started: runs.some((r) => r.moduleId === u.id && !r.completedAt) })),
    exams: modules.filter((m) => m.kind === "exam").map(({ id, title }) => {
      const status = !store.exams[id] ? "new" : examState(id).phase === "done" ? "done" : "running";
      const l = estimateSection(status === "done" ? examRight(id, true) : 0, 100), r = estimateSection(status === "done" ? examRight(id, false) : 0, 100);
      return { id, title, status, range: `${l.low + r.low} à ${l.high + r.high}` };
    }),
    stats: [...stats].map(([name, list]) => ({ category: name, right: list.filter(([, ok]) => ok).length, total: list.length })),
    dueReviews: due().length, doneToday, streak,
    pace: pace(30, today, null), examDate: null, daysToExam: null, access: `Prochain paiement le ${frenchDate(addMonths(new Date(), 1))}.`,
  };
}

/** The student area, running on this browser alone. */
export function Student({ slug }: { slug: string }) {
  const [, page, id] = slug.split("/");
  const mod = id ? moduleOf(id) : undefined;
  if (page === "seance" && mod?.kind === "unit") {
    const run = openRun(mod.id)!;
    return <Shell><Player key={run.id} runId={run.id} title={mod.title} lesson={mod.lesson} questions={run.ids.map((q) => toPlayer(q, mod.id))} answered={answered(run)} /></Shell>;
  }
  if (page === "revision") {
    const run = openRun(null);
    return <Shell>{run ? <Player key={run.id} runId={run.id} title="Tes erreurs à revoir" lesson={[]} questions={run.ids.map((q) => toPlayer(q, null))} answered={answered(run)} />
      : <div className="sheet"><h1 className="!text-3xl">Rien à revoir aujourd&apos;hui</h1><a className="btn mt-5" href="#programme">Retour au programme</a></div>}</Shell>;
  }
  if (page === "examen" && mod?.kind === "exam") {
    const attempt = store.exams[mod.id];
    if (!attempt) return (
      <Shell><div className="sheet grid gap-4">
        <h1 className="!text-3xl">{mod.title}</h1>
        <ul className="tick"><li>Listening : 100 questions en 45 minutes</li><li>Reading : 100 questions en 75 minutes</li><li>Chaque audio s&apos;écoute une seule fois</li></ul>
        <button className="btn" onClick={() => startExam(mod.id)}>Commencer le Listening</button>
      </div></Shell>
    );
    const state = examState(mod.id);
    if (state.phase === "done") return <Shell>
      <ExamResult title={mod.title} listeningRight={examRight(mod.id, true)} readingRight={examRight(mod.id, false)} corrections={corrections(mod.id)} />
      <button className="link mt-6" onClick={() => startExam(mod.id)}>Refaire cet examen</button>
    </Shell>;
    return <Shell><ExamRunner attemptId={mod.id} title={mod.title} questions={mod.questions.map((q) => toPlayer(q.id, mod.id))} answers={attempt.answers} initial={state} /></Shell>;
  }
  return <Shell wide><Dashboard {...data()} /></Shell>;
}
