import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export const UNITS = 30;
export const EXAMS = 4;

/** A module is visible once every question in it is published. */
export const visible = (): Prisma.ModuleWhereInput =>
  process.env.CONTENT_PREVIEW === "true" ? {} : { questions: { every: { status: "published" }, some: {} } };

export async function contentReady() {
  const published: Prisma.ModuleWhereInput = { questions: { every: { status: "published" }, some: {} } };
  const [units, exams] = await Promise.all(["unit", "exam"].map((kind) => db().module.count({ where: { ...published, kind } })));
  return units! >= UNITS && exams! >= EXAMS;
}
