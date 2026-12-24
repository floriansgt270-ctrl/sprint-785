import { site } from "@/config/site";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp, isSameOrigin, readJson } from "@/lib/request";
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

  const { SITE_URL, INVOICE_FOOTER } = process.env;
  const checkout = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "fr",
    line_items: [{
      quantity: 1,
      price_data: { currency: "eur", unit_amount: site.price * 100, product_data: { name: `${site.name}, programme de 30 jours`, description: `${site.accessMonths} mois d'accès, sans abonnement` } },
    }],
    customer_creation: "always",
    invoice_creation: { enabled: true, ...(INVOICE_FOOTER && { invoice_data: { footer: INVOICE_FOOTER } }) },
    metadata: { product: "programme", termsAcceptedAt: new Date().toISOString(), profile: JSON.stringify(parsed.data.profile ?? {}) },
    success_url: `${SITE_URL}/merci?commande={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE_URL}/acheter`,
  });
  return Response.json({ url: checkout.url });
}
