import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { DEFAULT_LEVEL, isLevel, LEVELS, type Level } from "./levels";

export const UNITS = 30;
export const EXAMS = 4;

/** A module is visible once every question in it is published. */
export const visible = (): Prisma.ModuleWhereInput =>
  process.env.CONTENT_PREVIEW === "true" ? {} : { questions: { every: { status: "published" }, some: {} } };

/** The levels a student can follow: those with all their sessions. The intermediate one is always there. */
export async function openLevels(): Promise<Level[]> {
  const groups = await db().module.groupBy({ by: ["level"], where: { kind: "unit", ...visible() }, _count: true });
  const complete = groups.filter((g) => g._count >= UNITS).map((g) => g.level).filter(isLevel);
  return [...new Set([...complete, DEFAULT_LEVEL])].sort();
}

/** Everything the offer lists: the three levels, their tests and the mock exams. */
export async function contentReady() {
  const published: Prisma.ModuleWhereInput = { questions: { every: { status: "published" }, some: {} } };
  const count = (where: Prisma.ModuleWhereInput) => db().module.count({ where: { ...published, ...where } });
  const [exams, placement, ...levels] = await Promise.all([
    count({ kind: "exam" }), count({ kind: "placement" }),
    ...LEVELS.flatMap((level) => [count({ kind: "unit", level }).then((n) => n >= UNITS), count({ kind: "check", level }).then((n) => n > 0)]),
  ]);
  return exams >= EXAMS && placement > 0 && levels.every(Boolean);
}
