// Loads content/**/*.json into the database. Safe to run again: questions edited in the
// admin page are kept, and a question whose text changed goes back to draft.
import "dotenv/config";
import { readdirSync, readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { moduleSchema } from "../src/lib/content-schema";

async function main() {
  const files = ["content/units", "content/exams"].flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => `${dir}/${f}`));
  const modules = files.map((file) => {
    const parsed = moduleSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) throw new Error(`${file}: ${parsed.error.message}`);
    return parsed.data;
  });

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  let changed = 0, kept = 0;
  for (const { questions, stimuli, ...mod } of modules) {
    await db.$transaction(async (tx) => {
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
  }
  console.log(`${modules.length} modules, ${modules.reduce((n, m) => n + m.questions.length, 0)} questions: ${changed} created or changed, ${kept} kept as edited.`);
  await db.$disconnect();
}
main().catch((error) => { console.error(error); process.exit(1); });
