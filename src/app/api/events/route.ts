import { db } from "@/lib/db";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp, isSameOrigin, readJson } from "@/lib/request";
import { eventSchema } from "@/lib/validation";

const allow = createLimiter(60, 60_000);

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return new Response(null, { status: 403 });
  if (!allow(clientIp(request.headers))) return new Response(null, { status: 429 });
  const parsed = eventSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });

  const { event, consented, repeat } = parsed.data;
  if (!repeat) {
    const day = new Date(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
    await db().dailyCount.upsert({
      where: { day_event: { day, event } },
      create: { day, event, count: 1 },
      update: { count: { increment: 1 } },
    });
  }
  if (consented) {
    const { visitorId, utm } = consented;
    await db().consentedEvent.create({
      data: { visitorId, event, utmSource: utm.source, utmCampaign: utm.campaign, utmContent: utm.content },
    });
  }
  return new Response(null, { status: 204 });
}
