"use server";
import { redirect } from "next/navigation";
import { visible } from "@/lib/content";
import { db } from "@/lib/db";
import { requireAccess } from "@/lib/session";

export async function startExam(moduleId: string) {
  const { user } = await requireAccess();
  const exam = await db().module.findFirst({ where: { id: moduleId, kind: "exam", ...visible() } });
  if (!exam) redirect("/programme");
  await db().$transaction(async (tx) => {
    // Serialises two quick clicks: only one attempt may be open.
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
    if (!(await tx.examAttempt.findFirst({ where: { userId: user.id, moduleId, finishedAt: null } }))) {
      await tx.examAttempt.create({ data: { userId: user.id, moduleId } });
    }
  });
  redirect(`/programme/examen/${moduleId}`);
}
