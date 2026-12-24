import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { db } from "@/lib/db";
import { sendLeadConfirmation } from "@/lib/email";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp, isSameOrigin, readJson } from "@/lib/request";
import { leadSchema } from "@/lib/validation";

const allow = createLimiter(5, 10 * 60_000);
const CONSENT_TEXT = "J'accepte de recevoir un email à l'ouverture du programme.";

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return new Response(null, { status: 403 });
  if (!allow(clientIp(request.headers))) return new Response(null, { status: 429 });
  const parsed = leadSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });

  const { email, utm, score } = parsed.data;
  const unsubscribeToken = randomBytes(24).toString("base64url");
  // Same answer whether or not the address is known, and never a second email.
  const { count } = await db().lead.createMany({
    data: [{
      email, unsubscribeToken, consentText: CONSENT_TEXT,
      utmSource: utm?.source, utmCampaign: utm?.campaign, utmContent: utm?.content,
      scoreLow: score?.low, scoreHigh: score?.high,
    }],
    skipDuplicates: true,
  });
  if (count) after(() => sendLeadConfirmation(email, unsubscribeToken));
  return new Response(null, { status: 204 });
}
