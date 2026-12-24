import { db } from "@/lib/db";
import { examPhase } from "@/lib/exam";
import { saveAnswer, settle } from "@/lib/exam-store";
import { isSameOrigin, readJson } from "@/lib/request";
import { getViewer } from "@/lib/session";
import { examSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return new Response(null, { status: 403 });
  const viewer = await getViewer();
  if (!viewer?.accessUntil) return new Response(null, { status: 401 });
  const parsed = examSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  const input = parsed.data;

  const found = await db().examAttempt.findFirst({ where: { id: input.attemptId, userId: viewer.user.id } });
  if (!found) return new Response(null, { status: 404 });
  let attempt = await settle(found);
  const { phase } = examPhase(attempt, new Date());

  if (input.action === "answer") {
    if (!(await saveAnswer(attempt, input.questionId, input.choice))) return new Response(null, { status: 409 });
  } else if (input.action === "endListening" && phase === "listening") {
    attempt = await db().examAttempt.update({ where: { id: attempt.id }, data: { listeningEndedAt: new Date() } });
  } else if (input.action === "startReading" && phase === "break") {
    // Only if not started yet: a second tab must not restart the clock.
    await db().examAttempt.updateMany({ where: { id: attempt.id, readingStartedAt: null }, data: { readingStartedAt: new Date() } });
    attempt = await db().examAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
  } else if (input.action === "finish" && phase === "reading") {
    attempt = await settle(attempt, true);
  }
  return Response.json({ ...examPhase(attempt, new Date()), now: Date.now() });
}
