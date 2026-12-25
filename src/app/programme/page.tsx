import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Dashboard, type DashboardData } from "@/components/student/Dashboard";
import { Shell } from "@/components/student/Shell";
import { visible } from "@/lib/content";
import { addDays, daysBetween, frenchDate, parisDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { estimateSection, examPhase } from "@/lib/exam";
import { levels } from "@/lib/levels";
import { pace } from "@/lib/schedule";
import { requireAccess } from "@/lib/session";
import { countDue, findTest, followedLevel, studentUnits } from "@/lib/study";
import { saveGoal } from "../compte/actions";

export const metadata: Metadata = { title: "Ton programme", robots: { index: false } };

export default async function Page() {
  const { user, accessUntil, cancelled } = await requireAccess();
  const now = new Date();
  const today = parisDay(now);

  if (!user.onboardedAt) {
    return (
      <Shell>
        <form action={saveGoal} className="sheet grid gap-5">
          <h1 className="!text-3xl">Quand passes-tu le TOEIC ?</h1>
          <p>On règle le rythme de tes séances sur cette date. Tu pourras la changer.</p>
          <label className="grid gap-1.5 font-semibold">Date du test, si tu la connais<input className="input font-normal" type="date" name="examDate" min={addDays(today, 1).toISOString().slice(0, 10)} /></label>
          <label className="flex items-start gap-3"><input className="mt-1 size-5 accent-action" type="checkbox" name="reminders" />Envoie-moi un rappel par email les jours où je n&apos;ai pas fait ma séance.</label>
          <button className="btn">Voir mon programme</button>
        </form>
      </Shell>
    );
  }

  // Someone who already started keeps the sessions under way.
  if (!user.level && (await findTest("placement")) && !(await db().studyRun.count({ where: { userId: user.id, module: { kind: "unit" } } }))) redirect("/programme/niveau");

  const level = await followedLevel(user);
  const [units, check, runs, exams, attempts, dueReviews, grouped] = await Promise.all([
    studentUnits(user, level),
    findTest("check", level),
    // Sessions and reviews, not the tests.
    db().studyRun.findMany({ where: { userId: user.id, OR: [{ moduleId: null }, { module: { kind: "unit" } }] }, select: { moduleId: true, completedAt: true } }),
    db().module.findMany({ where: { kind: "exam", ...visible() }, orderBy: { position: "asc" }, select: { id: true, title: true, _count: { select: { questions: true } } } }),
    db().examAttempt.findMany({ where: { userId: user.id }, orderBy: { listeningStartedAt: "desc" } }),
    countDue(user.id, today),
    db().$queryRaw<{ category: string; right: number; total: number }[]>`
      SELECT q."category", count(*) FILTER (WHERE a."correct")::int AS "right", count(*)::int AS "total"
      FROM "Attempt" a JOIN "Question" q ON q."id" = a."questionId" JOIN "Module" m ON m."id" = q."moduleId"
      WHERE m."kind" = 'unit' AND a."userId" = ${user.id} GROUP BY q."category" ORDER BY q."category"`,
  ]);
  const completed = runs.filter((r) => r.completedAt);
  const doneIds = new Set(completed.map((r) => r.moduleId));
  const startedIds = new Set(runs.filter((r) => !r.completedAt).map((r) => r.moduleId));
  const days = new Set(completed.map((r) => parisDay(r.completedAt!).getTime()));
  // A day without a session yet does not break the series before midnight.
  let streak = 0;
  for (let d = days.has(today.getTime()) ? today : addDays(today, -1); days.has(d.getTime()); d = addDays(d, -1)) streak++;
  const doneToday = completed.filter((r) => r.moduleId && parisDay(r.completedAt!).getTime() === today.getTime()).length;
  const remaining = units.filter((u) => !doneIds.has(u.id)).length;
  const examDate = user.examDate && user.examDate >= today ? user.examDate : null;

  const data: DashboardData = {
    level: user.level || check ? levels[level].name : null, checkReady: Boolean(check) && units.length > 0 && remaining === 0,
    units: units.map((u) => ({ ...u, done: doneIds.has(u.id), started: startedIds.has(u.id) })),
    exams: exams.map((e) => {
      const attempt = attempts.find((a) => a.moduleId === e.id);
      const done = attempt && examPhase(attempt, now).phase === "done";
      let range: string | null = null;
      if (done && attempt.finishedAt) {
        const l = estimateSection(attempt.listeningRight ?? 0, 100), r = estimateSection(attempt.readingRight ?? 0, 100);
        range = `${l.low + r.low} à ${l.high + r.high}`;
      }
      return { id: e.id, title: e.title, status: !attempt ? "new" : done ? "done" : "running", range };
    }),
    stats: grouped, dueReviews, doneToday, streak,
    // Sessions already done today count in the day's rhythm.
    pace: pace(remaining + doneToday, today, examDate),
    examDate: user.examDate && frenchDate(user.examDate),
    daysToExam: user.examDate && daysBetween(today, user.examDate),
    access: `${cancelled ? "Accès jusqu'au" : "Prochain paiement le"} ${frenchDate(accessUntil)}.`,
  };
  return <Shell wide><Dashboard {...data} /></Shell>;
}
