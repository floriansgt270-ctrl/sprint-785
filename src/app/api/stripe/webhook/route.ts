import type Stripe from "stripe";
import { handleStripeEvent } from "@/lib/purchase";
import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } = process.env;
  if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET) return new Response(null, { status: 503 });
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", STRIPE_WEBHOOK_SECRET);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  // An error answers 500 and rolls everything back: Stripe then sends the event again.
  await handleStripeEvent(event);
  return Response.json({ received: true });
}
