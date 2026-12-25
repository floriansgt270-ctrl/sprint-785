// Loads content/**/*.json into the database.
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { moduleSchema } from "../src/lib/content-schema";
import { importModule } from "../src/lib/import-content";

async function main() {
  const files = ["content/units", "content/exams", "content/tests"].filter((dir) => existsSync(dir)).flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => `${dir}/${f}`));
  const modules = files.map((file) => {
    const parsed = moduleSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) throw new Error(`${file}: ${parsed.error.message}`);
    return parsed.data;
  });

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  let changed = 0, kept = 0;
  for (const mod of modules) {
    const result = await importModule(db, mod);
    changed += result.changed;
    kept += result.kept;
  }
  console.log(`${modules.length} modules, ${modules.reduce((n, m) => n + m.questions.length, 0)} questions: ${changed} created or changed, ${kept} kept as edited.`);
  await db.$disconnect();
}
main().catch((error) => { console.error(error); process.exit(1); });
