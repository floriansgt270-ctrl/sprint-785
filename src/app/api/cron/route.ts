import { db } from "@/lib/db";
import { KEEP_MONTHS } from "@/config/legal";
import { addDays, addMonths, parisDay } from "@/lib/dates";
import { sendAccessEnding, sendReminder } from "@/lib/email";
import { safeEqual } from "@/lib/signing";

/** Sends once, even if the job runs twice; a failed email is tried again next time. */
async function once(key: string, userId: string, send: () => Promise<boolean>) {
  if (!(await db().emailLog.createMany({ data: [{ key, userId }], skipDuplicates: true })).count) return 0;
  const sent = await send().catch(() => false);
  if (!sent) await db().emailLog.delete({ where: { key } });
  return sent ? 1 : 0;
}

/** Once a day, in the late afternoon: reminders, end of access, and removal of old data. */
export async function POST(request: Request) {
  const { CRON_SECRET } = process.env;
  if (!CRON_SECRET || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${CRON_SECRET}`)) return new Response(null, { status: 401 });

  const now = new Date();
  const today = parisDay(now);
  const day = today.toISOString().slice(0, 10);
  const oldest = addMonths(now, -KEEP_MONTHS);
  const users = await db().user.findMany({
    where: { purchases: { some: { status: "paid", accessUntil: { gt: now } } } },
    include: {
      purchases: { where: { status: "paid" }, orderBy: { accessUntil: "desc" }, take: 1 },
      runs: { where: { completedAt: { not: null } }, orderBy: { completedAt: "desc" }, take: 1 },
    },
  });
  let reminders = 0, endings = 0;
  for (const user of users) {
    const purchase = user.purchases[0]!;
    const last = user.runs[0]?.completedAt;
    const examPassed = user.examDate && user.examDate < today;
    if (user.reminders && !examPassed && !(last && parisDay(last).getTime() === today.getTime())) {
      reminders += await once(`reminder:${user.id}:${day}`, user.id, () => sendReminder(user.email, user.id));
    }
    if (purchase.cancelled && purchase.accessUntil < addDays(now, 7)) {
      endings += await once(`ending:${purchase.id}:${purchase.accessUntil.toISOString().slice(0, 10)}`, user.id, () => sendAccessEnding(user.email, purchase.accessUntil));
    }
  }
  await Promise.all([
    db().consentedEvent.deleteMany({ where: { createdAt: { lt: addDays(now, -390) } } }),
    db().lead.deleteMany({ where: { consentAt: { lt: oldest } } }),
    // Purchases stay, without the person, for the accounts.
    db().user.deleteMany({ where: { createdAt: { lt: oldest }, purchases: { every: { accessUntil: { lt: oldest } } } } }),
    db().loginToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    db().authSession.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  return Response.json({ reminders, endings });
}
