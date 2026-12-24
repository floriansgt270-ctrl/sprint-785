import { db } from "@/lib/db";
import { safeEqual, sign } from "@/lib/signing";

/** One-click stop from a mail app. The signature is the authorisation. */
export async function POST(request: Request) {
  const [userId, signature] = (new URL(request.url).searchParams.get("token") ?? "").split(".");
  if (!userId || !signature || !safeEqual(signature, sign("reminders-off", userId))) return new Response(null, { status: 400 });
  await db().user.updateMany({ where: { id: userId }, data: { reminders: false } });
  return new Response("Tu ne recevras plus de rappels.", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
