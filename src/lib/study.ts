import "server-only";
import type { Prisma, User } from "@/generated/prisma/client";
import { openLevels, visible } from "./content";
import { parisDay } from "./dates";
import { db } from "./db";
import { DEFAULT_LEVEL, placementLevel, placementProfile, type Level } from "./levels";
import type { PlayerQuestion } from "./player-types";
import { MAX_REVIEWS, nextReview } from "./reviews";
import { orderUnits, type Profile } from "./schedule";

const withStimulus = { stimulus: true, module: { select: { level: true } } } satisfies Prisma.QuestionInclude;
type FullQuestion = Prisma.QuestionGetPayload<{ include: { stimulus: true } }> & { module?: { level: number } };

/** What the browser may see before answering: never the answer or its explanation. */
export const toPlayer = (q: FullQuestion, review = false): PlayerQuestion => ({
  id: q.id, part: q.part, text: q.text, options: q.options, spoken: q.spoken, slow: !!q.module && q.module.level < DEFAULT_LEVEL, image: q.image, audioUrl: q.audioUrl, review,
  stimulus: q.stimulus && { id: q.stimulus.id, kind: q.stimulus.kind as "text" | "audio", text: q.stimulus.text, audioUrl: q.stimulus.audioUrl },
});

/** The level followed: the student's own, or the default one while that level has no sessions yet. */
export async function followedLevel(user: User): Promise<Level> {
  return (await openLevels()).find((l) => l === user.level) ?? DEFAULT_LEVEL;
}

export async function studentUnits(user: User, level: Level) {
  const units = await db().module.findMany({ where: { kind: "unit", level, ...visible() }, select: { id: true, category: true, position: true, title: true } });
  return orderUnits(units, user.profile as Profile);
}

export async function levelDone(user: User, level: Level) {
  const units = await studentUnits(user, level);
  const done = await db().studyRun.findMany({ where: { userId: user.id, completedAt: { not: null }, moduleId: { in: units.map((u) => u.id) } }, distinct: ["moduleId"], select: { moduleId: true } });
  return units.length > 0 && done.length === units.length;
}

const dueReviews = (userId: string, today: Date) =>
  db().reviewItem.findMany({ where: { userId, dueOn: { lte: today } }, orderBy: { dueOn: "asc" }, take: MAX_REVIEWS });
export const countDue = (userId: string, today: Date) => db().reviewItem.count({ where: { userId, dueOn: { lte: today } } });

/** The placement test or the end-of-level test, once a person has reviewed it. */
export const findTest = (kind: "placement" | "check", level?: Level) => db().module.findFirst({ where: { kind, level, ...visible() } });

/** A test has no reviews and is started on purpose, never by opening a page. */
export async function startTest(userId: string, moduleId: string) {
  if (await db().studyRun.findFirst({ where: { userId, moduleId, completedAt: null } })) return;
  const questions = await db().question.findMany({ where: { moduleId }, orderBy: { position: "asc" }, select: { id: true } });
  await db().studyRun.create({ data: { userId, moduleId, questionIds: questions.map((q) => q.id) } });
}
export const lastTest = (userId: string, moduleId: string) => db().studyRun.findFirst({ where: { userId, moduleId }, orderBy: { startedAt: "desc" } });

/** What a finished test needs for its result. */
export async function testAnswers(runId: string) {
  const attempts = await db().attempt.findMany({ where: { runId }, include: { question: { select: { difficulty: true, category: true, position: true } } } });
  return attempts.sort((a, b) => a.question.position - b.question.position)
    .map(({ questionId, correct, question: { difficulty, category } }) => ({ questionId, correct, difficulty, category }));
}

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
  const question = await db().question.findUnique({ where: { id: input.questionId }, include: { module: { select: { kind: true } } } });
  if (!question || input.choice >= question.options.length) return null;

  const attempt = await db().$transaction(async (tx) => {
    const { count } = await tx.attempt.createMany({
      data: [{ ...input, userId, correct: input.choice === question.answer }], skipDuplicates: true,
    });
    // A second tap or a retry: the first answer stands.
    if (!count) return tx.attempt.findUniqueOrThrow({ where: { runId_questionId: { runId: run.id, questionId: question.id } } });

    const key = { userId_questionId: { userId, questionId: question.id } };
    const correct = input.choice === question.answer;
    // Tests measure: their questions do not come back, they could be far above the student's level.
    const isTest = question.module.kind !== "unit";
    const next = isTest ? "none" : nextReview(await tx.reviewItem.findUnique({ where: key }), correct, parisDay(new Date()));
    if (next === "learned") await tx.reviewItem.delete({ where: key });
    else if (next !== "none") await tx.reviewItem.upsert({ where: key, create: { userId, questionId: question.id, ...next }, update: next });

    if ((await tx.attempt.count({ where: { runId: run.id } })) >= run.questionIds.length) {
      await tx.studyRun.update({ where: { id: run.id }, data: { completedAt: new Date() } });
      if (question.module.kind === "placement") {
        const answers = (await tx.attempt.findMany({ where: { runId: run.id }, include: { question: { select: { difficulty: true, category: true } } } }))
          .map((a) => ({ correct: a.correct, ...a.question }));
        await tx.user.update({ where: { id: userId }, data: { level: placementLevel(answers), profile: placementProfile(answers) } });
      }
    }
    return { choice: input.choice, correct };
  });
  return { choice: attempt.choice, correct: attempt.correct, answer: question.answer, explanation: question.explanation };
}
