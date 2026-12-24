import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Player } from "@/components/student/Player";
import { Shell } from "@/components/student/Shell";
import { visible } from "@/lib/content";
import { db } from "@/lib/db";
import { requireAccess } from "@/lib/session";
import { openRun, runQuestions } from "@/lib/study";

export const metadata: Metadata = { title: "Séance", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ unit: string }> }) {
  const { user } = await requireAccess();
  const unit = await db().module.findFirst({ where: { id: (await params).unit, kind: "unit", ...visible() } });
  const run = unit && (await openRun(user, unit.id));
  if (!run) notFound();
  return <Shell><Player key={run.id} runId={run.id} title={unit.title} lesson={unit.lesson} {...await runQuestions(run)} /></Shell>;
}
