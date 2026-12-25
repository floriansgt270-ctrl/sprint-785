import { site } from "@/config/site";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp, isSameOrigin, readJson } from "@/lib/request";
import { getViewer } from "@/lib/session";
import { salesOpen } from "@/lib/sales";
import { stripe } from "@/lib/stripe";
import { checkoutSchema } from "@/lib/validation";

const allow = createLimiter(10, 10 * 60_000);

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return new Response(null, { status: 403 });
  if (!allow(clientIp(request.headers))) return new Response(null, { status: 429 });
  const parsed = checkoutSchema.safeParse(await readJson(request));
  if (!parsed.success) return new Response(null, { status: 400 });
  if (!(await salesOpen())) return new Response(null, { status: 409 });

  const { SITE_URL } = process.env;
  // Never two subscriptions for someone who is logged in.
  if ((await getViewer())?.accessUntil) return Response.json({ url: `${SITE_URL}/compte` });
  const checkout = await stripe().checkout.sessions.create({
    mode: "subscription",
    locale: "fr",
    line_items: [{
      quantity: 1,
      price_data: { currency: "eur", unit_amount: site.price * 100, recurring: { interval: "month" }, product_data: { name: `${site.name}, programme de 30 jours`, description: "Abonnement mensuel sans engagement, résiliable à tout moment" } },
    }],
    metadata: { product: "programme", termsAcceptedAt: new Date().toISOString(), profile: JSON.stringify(parsed.data.profile ?? {}) },
    success_url: `${SITE_URL}/merci?commande={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE_URL}/acheter`,
  });
  return Response.json({ url: checkout.url });
}
