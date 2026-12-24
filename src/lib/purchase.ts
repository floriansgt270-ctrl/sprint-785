import "server-only";
import type Stripe from "stripe";
import { site } from "@/config/site";
import { db } from "./db";
import { addMonths } from "./dates";
import { sendWelcome } from "./email";
import { createLoginLink } from "./session";
import { profileSchema } from "./validation";

export const euros = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

function readProfile(raw: string | undefined) {
  try {
    return profileSchema.parse(JSON.parse(raw ?? "{}"));
  } catch {
    return {};
  }
}

/** Opens the access for a paid Checkout session. Returns what the confirmation email needs. */
async function grantAccess(checkout: Stripe.Checkout.Session, tx: Pick<ReturnType<typeof db>, "user" | "purchase">) {
  const email = checkout.customer_details?.email?.trim().toLowerCase();
  if (checkout.payment_status !== "paid" || checkout.metadata?.product !== "programme" || !email) return null;
  if (await tx.purchase.findUnique({ where: { stripeSessionId: checkout.id } })) return null;
  const profile = readProfile(checkout.metadata.profile);
  const known = Object.keys(profile).length > 0;
  const user = await tx.user.upsert({ where: { email }, create: { email, profile }, update: known ? { profile } : {} });
  // Someone who buys again before the end keeps the remaining time.
  const current = await tx.purchase.findFirst({ where: { userId: user.id, status: "paid" }, orderBy: { accessUntil: "desc" } });
  const now = new Date();
  const from = current && current.accessUntil > now ? current.accessUntil : now;
  const purchase = await tx.purchase.create({
    data: {
      userId: user.id, stripeSessionId: checkout.id, amount: checkout.amount_total ?? 0, currency: checkout.currency ?? "eur",
      paymentIntent: typeof checkout.payment_intent === "string" ? checkout.payment_intent : (checkout.payment_intent?.id ?? null),
      termsAcceptedAt: new Date(checkout.metadata.termsAcceptedAt ?? now), accessUntil: addMonths(from, site.accessMonths),
    },
  });
  return { user, purchase };
}

/** Handles one Stripe event. Recorded with its effects in one transaction: a replay does nothing. */
export async function handleStripeEvent(event: Stripe.Event) {
  const granted = await db().$transaction(async (tx) => {
    const { count } = await tx.stripeEvent.createMany({ data: [{ id: event.id }], skipDuplicates: true });
    if (!count) return null;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        return grantAccess(event.data.object, tx);
      case "charge.refunded": {
        const { payment_intent, refunded } = event.data.object;
        const id = typeof payment_intent === "string" ? payment_intent : payment_intent?.id;
        // A partial refund keeps the access open.
        if (refunded && id) await tx.purchase.updateMany({ where: { paymentIntent: id }, data: { status: "refunded" } });
        return null;
      }
      default:
        return null;
    }
  });
  if (!granted) return;
  const { user, purchase } = granted;
  try {
    await sendWelcome(user.email, await createLoginLink(user.id, 24 * 60), euros(purchase.amount), purchase.accessUntil);
  } catch (error) {
    // The access is open: the student can still ask for a login link.
    console.error("Welcome email failed:", error);
  }
}
