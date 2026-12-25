"use server";
import { redirect } from "next/navigation";
import { openLevels } from "@/lib/content";
import { db } from "@/lib/db";
import { requireAccess } from "@/lib/session";
import { findTest, startTest } from "@/lib/study";

export async function startPlacement() {
  const { user } = await requireAccess();
  const test = await findTest("placement");
  if (test) await startTest(user.id, test.id);
  redirect("/programme/niveau");
}

export async function chooseLevel(form: FormData) {
  const { user } = await requireAccess();
  const level = (await openLevels()).find((l) => String(l) === form.get("level"));
  if (!level) redirect("/programme/niveau");
  await db().user.update({ where: { id: user.id }, data: { level } });
  redirect("/programme");
}
