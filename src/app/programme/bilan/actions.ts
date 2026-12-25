"use server";
import { redirect } from "next/navigation";
import { openLevels } from "@/lib/content";
import { db } from "@/lib/db";
import { passed } from "@/lib/levels";
import { requireAccess } from "@/lib/session";
import { findTest, followedLevel, lastTest, levelDone, startTest, testAnswers } from "@/lib/study";

export async function startCheck() {
  const { user } = await requireAccess();
  const level = await followedLevel(user);
  const test = await findTest("check", level);
  if (test && (await levelDone(user, level))) await startTest(user.id, test.id);
  redirect("/programme/bilan");
}

export async function nextLevel() {
  const { user } = await requireAccess();
  const level = await followedLevel(user);
  const test = await findTest("check", level);
  const run = test && (await lastTest(user.id, test.id));
  const next = (await openLevels()).find((l) => l === level + 1);
  if (!run?.completedAt || !next) redirect("/programme/bilan");
  const answers = await testAnswers(run.id);
  if (!passed(answers.filter((a) => a.correct).length, answers.length)) redirect("/programme/bilan");
  await db().user.update({ where: { id: user.id }, data: { level: next } });
  redirect("/programme");
}
