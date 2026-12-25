import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { DEFAULT_LEVEL, isLevel, type Level } from "./levels";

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

export async function contentReady() {
  const published: Prisma.ModuleWhereInput = { questions: { every: { status: "published" }, some: {} } };
  const [units, exams] = await Promise.all([{ kind: "unit", level: DEFAULT_LEVEL }, { kind: "exam" }].map((where) => db().module.count({ where: { ...published, ...where } })));
  return units! >= UNITS && exams! >= EXAMS;
}
