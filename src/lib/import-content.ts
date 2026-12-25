import type { z } from "zod";
import type { PrismaClient } from "@/generated/prisma/client";
import type { moduleSchema } from "@/lib/content-schema";

/** Safe to run again: questions edited in the admin page are kept. A changed question goes back to draft, and so does the whole session when its lesson changed. */
export async function importModule(db: PrismaClient, { questions, stimuli, ...mod }: z.output<typeof moduleSchema>) {
  let changed = 0, kept = 0;
  await db.$transaction(async (tx) => {
    const old = await tx.module.findUnique({ where: { id: mod.id }, select: { lesson: true } });
    if (old && JSON.stringify(old.lesson) !== JSON.stringify(mod.lesson)) await tx.question.updateMany({ where: { moduleId: mod.id }, data: { status: "draft" } });
    await tx.module.upsert({ where: { id: mod.id }, create: mod, update: mod });
    const existing = new Map((await tx.question.findMany({ where: { moduleId: mod.id } })).map((q) => [q.id, q]));
    const edited = new Set([...existing.values()].filter((q) => q.editedAt).map((q) => q.stimulusId));
    for (const [key, s] of Object.entries(stimuli)) {
      const id = `${mod.id}-${key}`;
      if (edited.has(id)) continue;
      const before = await tx.stimulus.findUnique({ where: { id } });
      if (before?.kind === s.kind && before.text === s.text) continue;
      await tx.stimulus.upsert({ where: { id }, create: { id, ...s }, update: s });
      await tx.question.updateMany({ where: { stimulusId: id }, data: { status: "draft" } });
    }
    for (const [i, { stimulus, ...q }] of questions.entries()) {
      const data = { ...q, moduleId: mod.id, position: i + 1, stimulusId: stimulus && `${mod.id}-${stimulus}` };
      const before = existing.get(q.id);
      if (before?.editedAt) { kept++; continue; }
      if (before && Object.entries(data).every(([k, v]) => JSON.stringify(before[k as keyof typeof before]) === JSON.stringify(v))) continue;
      await tx.question.upsert({ where: { id: q.id }, create: data, update: { ...data, status: "draft" } });
      changed++;
    }
  }, { timeout: 60_000 });
  return { changed, kept };
}
