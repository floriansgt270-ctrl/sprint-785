import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExamResult } from "@/components/student/ExamResult";
import { ExamRunner } from "@/components/student/ExamRunner";
import { Shell } from "@/components/student/Shell";
import { visible } from "@/lib/content";
import { db } from "@/lib/db";
import { examPhase } from "@/lib/exam";
import { settle } from "@/lib/exam-store";
import { requireAccess } from "@/lib/session";
import { toPlayer } from "@/lib/study";
import { startExam } from "./actions";

export const metadata: Metadata = { title: "Examen blanc", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireAccess();
  const exam = await db().module.findFirst({ where: { id: (await params).id, kind: "exam", ...visible() } });
  if (!exam) notFound();
  const last = await db().examAttempt.findFirst({ where: { userId: user.id, moduleId: exam.id }, orderBy: { listeningStartedAt: "desc" } });
  if (!last) {
    return (
      <Shell>
        <form action={startExam.bind(null, exam.id)} className="sheet grid gap-4">
          <h1 className="!text-3xl">{exam.title}</h1>
          <ul className="tick"><li>Listening : 100 questions en 45 minutes</li><li>Reading : 100 questions en 75 minutes</li><li>Chaque audio s&apos;écoute une seule fois</li></ul>
          <p>Le chrono démarre tout de suite et continue même si tu fermes la page. Tes réponses sont enregistrées au fur et à mesure. Mets tes écouteurs et ouvre cette page dans Safari ou Chrome.</p>
          <button className="btn">Commencer le Listening</button>
        </form>
      </Shell>
    );
  }
  const attempt = await settle(last);
  const questions = await db().question.findMany({ where: { moduleId: exam.id }, orderBy: { position: "asc" }, include: { stimulus: true } });
  const answers = attempt.answers as Record<string, number>;
  const now = new Date();
  const state = examPhase(attempt, now);
  if (state.phase !== "done") {
    return <Shell><ExamRunner attemptId={attempt.id} title={exam.title} questions={questions.map((q) => toPlayer(q))} answers={answers} initial={{ ...state, now: now.getTime() }} /></Shell>;
  }
  return (
    <Shell>
      <ExamResult title={exam.title} listeningRight={attempt.listeningRight ?? 0} readingRight={attempt.readingRight ?? 0}
        corrections={questions.map((q) => ({ ...toPlayer(q), choice: answers[q.id] ?? null, answer: q.answer, explanation: q.explanation }))} />
      <details className="mt-6 !border-0"><summary>Refaire cet examen</summary>
        <form action={startExam.bind(null, exam.id)} className="grid gap-3">
          <p>Le chrono démarre tout de suite. Ce résultat sera remplacé par le nouveau.</p>
          <button className="btn quiet justify-self-start">Recommencer le Listening</button>
        </form>
      </details>
    </Shell>
  );
}
