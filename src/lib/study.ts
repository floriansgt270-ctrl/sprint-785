import "server-only";
import type { Prisma, User } from "@/generated/prisma/client";
import { visible } from "./content";
import { parisDay } from "./dates";
import { db } from "./db";
import type { PlayerQuestion } from "./player-types";
import { MAX_REVIEWS, nextReview } from "./reviews";
import { orderUnits, type Profile } from "./schedule";

const withStimulus = { stimulus: true } satisfies Prisma.QuestionInclude;
type FullQuestion = Prisma.QuestionGetPayload<{ include: typeof withStimulus }>;

/** What the browser may see before answering: never the answer or its explanation. */
export const toPlayer = (q: FullQuestion, review = false): PlayerQuestion => ({
  id: q.id, part: q.part, text: q.text, options: q.options, spoken: q.spoken, image: q.image, audioUrl: q.audioUrl, review,
  stimulus: q.stimulus && { id: q.stimulus.id, kind: q.stimulus.kind as "text" | "audio", text: q.stimulus.text, audioUrl: q.stimulus.audioUrl },
});

export async function studentUnits(user: User) {
  const units = await db().module.findMany({ where: { kind: "unit", ...visible() }, select: { id: true, category: true, position: true, title: true } });
  return orderUnits(units, user.profile as Profile);
}

const dueReviews = (userId: string, today: Date) =>
  db().reviewItem.findMany({ where: { userId, dueOn: { lte: today } }, orderBy: { dueOn: "asc" }, take: MAX_REVIEWS });
export const countDue = (userId: string, today: Date) => db().reviewItem.count({ where: { userId, dueOn: { lte: today } } });

/** Resumes the open sitting for this unit (or for reviews when moduleId is null), or starts one. */
export async function openRun(user: User, moduleId: string | null) {
  const open = await db().studyRun.findFirst({ where: { userId: user.id, moduleId, completedAt: null }, orderBy: { startedAt: "desc" } });
  if (open) return open;
  const due = await dueReviews(user.id, parisDay(new Date()));
  const fresh = moduleId
    ? await db().question.findMany({ where: { moduleId }, orderBy: { position: "asc" }, select: { id: true } })
    : [];
  const ids = [...new Set([...due.map((r) => r.questionId), ...fresh.map((q) => q.id)])];
  return ids.length ? db().studyRun.create({ data: { userId: user.id, moduleId, questionIds: ids } }) : null;
}

export async function runQuestions(run: { id: string; moduleId: string | null; questionIds: string[] }) {
  const [questions, attempts] = await Promise.all([
    db().question.findMany({ where: { id: { in: run.questionIds } }, include: withStimulus }),
    db().attempt.findMany({ where: { runId: run.id } }),
  ]);
  const byId = new Map(questions.map((q) => [q.id, q]));
  return {
    questions: run.questionIds.flatMap((id) => { const q = byId.get(id); return q ? [toPlayer(q, q.moduleId !== run.moduleId)] : []; }),
    answered: Object.fromEntries(attempts.map((a) => [a.questionId, a.correct])),
  };
}

export async function recordAnswer(userId: string, input: { runId: string; questionId: string; choice: number; durationMs: number }) {
  const run = await db().studyRun.findFirst({ where: { id: input.runId, userId } });
  if (!run?.questionIds.includes(input.questionId)) return null;
  const question = await db().question.findUnique({ where: { id: input.questionId } });
  if (!question || input.choice >= question.options.length) return null;

  const attempt = await db().$transaction(async (tx) => {
    const { count } = await tx.attempt.createMany({
      data: [{ ...input, userId, correct: input.choice === question.answer }], skipDuplicates: true,
    });
    // A second tap or a retry: the first answer stands.
    if (!count) return tx.attempt.findUniqueOrThrow({ where: { runId_questionId: { runId: run.id, questionId: question.id } } });

    const key = { userId_questionId: { userId, questionId: question.id } };
    const correct = input.choice === question.answer;
    const next = nextReview(await tx.reviewItem.findUnique({ where: key }), correct, parisDay(new Date()));
    if (next === "learned") await tx.reviewItem.delete({ where: key });
    else if (next !== "none") await tx.reviewItem.upsert({ where: key, create: { userId, questionId: question.id, ...next }, update: next });

    if ((await tx.attempt.count({ where: { runId: run.id } })) >= run.questionIds.length) {
      await tx.studyRun.update({ where: { id: run.id }, data: { completedAt: new Date() } });
    }
    return { choice: input.choice, correct };
  });
  return { choice: attempt.choice, correct: attempt.correct, answer: question.answer, explanation: question.explanation };
}
