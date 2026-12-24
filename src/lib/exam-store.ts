import "server-only";
import type { ExamAttempt } from "@/generated/prisma/client";
import { db } from "./db";
import { examPhase, isListening } from "./exam";

type Answers = Record<string, number>;

/** Closes an exam whose time is up, or that the student ends, and counts the right answers. */
export async function settle(attempt: ExamAttempt, force = false): Promise<ExamAttempt> {
  if (attempt.finishedAt || (!force && examPhase(attempt, new Date()).phase !== "done")) return attempt;
  const answers = attempt.answers as Answers;
  const questions = await db().question.findMany({ where: { moduleId: attempt.moduleId }, select: { id: true, part: true, answer: true } });
  const right = questions.filter((q) => answers[q.id] === q.answer);
  const listeningRight = right.filter((q) => isListening(q.part)).length;
  return db().examAttempt.update({
    where: { id: attempt.id },
    data: { finishedAt: new Date(), listeningRight, readingRight: right.length - listeningRight },
  });
}

export async function saveAnswer(attempt: ExamAttempt, questionId: string, choice: number) {
  const { phase } = examPhase(attempt, new Date());
  if (phase !== "listening" && phase !== "reading") return false;
  const question = await db().question.findFirst({ where: { id: questionId, moduleId: attempt.moduleId } });
  if (!question || choice >= question.options.length || isListening(question.part) !== (phase === "listening")) return false;
  // One statement, so that two quick answers cannot erase each other.
  await db().$executeRaw`UPDATE "ExamAttempt" SET "answers" = "answers" || jsonb_build_object(${questionId}::text, ${choice}::int) WHERE "id" = ${attempt.id} AND "finishedAt" IS NULL`;
  return true;
}
