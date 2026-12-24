import { moduleSchema } from "@/lib/content-schema";
import { db } from "@/lib/db";
import { importModule } from "@/lib/import-content";
import { safeEqual } from "@/lib/signing";

/** Loads one file of content/ as drafts, for a host whose database is not reachable from outside. */
export async function POST(request: Request) {
  const { CRON_SECRET } = process.env;
  if (!CRON_SECRET || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${CRON_SECRET}`)) return new Response(null, { status: 401 });
  const parsed = moduleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.message }, { status: 400 });
  return Response.json(await importModule(db(), parsed.data));
}
