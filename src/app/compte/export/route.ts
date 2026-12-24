import { db } from "@/lib/db";
import { getViewer } from "@/lib/session";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return new Response(null, { status: 401 });
  const user = await db().user.findUniqueOrThrow({ where: { id: viewer.user.id }, include: { purchases: true, runs: true, attempts: true, reviews: true, examAttempts: true } });
  const lead = await db().lead.findUnique({ where: { email: user.email }, omit: { unsubscribeToken: true } });
  return new Response(JSON.stringify({ ...user, lead }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="mes-donnees.json"', "Cache-Control": "no-store" },
  });
}
