import "server-only";
import type Stripe from "stripe";
import { db } from "./db";
import { sendEmail, sendPaymentFailed, sendWelcome } from "./email";
import { createLoginLink } from "./session";
import { stripe } from "./stripe";
import { profileSchema } from "./validation";

export const euros = (cents: number) => (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

type Tx = Parameters<Parameters<ReturnType<typeof db>["$transaction"]>[0]>[0];
const idOf = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : ref?.id);

function readProfile(raw: string | undefined) {
  try {
    return profileSchema.parse(JSON.parse(raw ?? "{}"));
  } catch {
    return {};
  }
}

/** What a subscription gives right now. Always read from Stripe: its events can arrive late or in any order. */
async function readSubscription(id: string, before?: Date) {
  const sub = await stripe().subscriptions.retrieve(id, { expand: ["latest_invoice.payments"] });
  const item = sub.items.data[0]!;
  const invoice = typeof sub.latest_invoice === "string" ? null : sub.latest_invoice;
  const active = sub.status === "active";
  // A month that is not paid opens nothing: the access stops where that month starts.
  const stop = new Date((sub.ended_at && sub.status === "canceled" ? sub.ended_at : item.current_period_start) * 1000);
  const paymentIntent = idOf(invoice?.payments?.data.find((p) => p.status === "paid")?.payment.payment_intent);
  return {
    accessUntil: active ? new Date(item.current_period_end * 1000) : before && before < stop ? before : stop,
    cancelled: sub.status === "canceled" || sub.cancel_at_period_end || sub.cancel_at !== null,
    unpaidInvoiceUrl: sub.status === "past_due" || sub.status === "unpaid" ? (invoice?.hosted_invoice_url ?? null) : null,
    ...(paymentIntent && { paymentIntent }),
  };
}

/** Stops the subscription at once, without a new charge. Safe to call again. */
export async function endSubscription(id: string) {
  const { status } = await stripe().subscriptions.retrieve(id);
  if (status !== "canceled" && status !== "incomplete_expired") await stripe().subscriptions.cancel(id);
}

/** Opens the access for a paid Checkout session. Returns what the confirmation email needs. */
async function grantAccess(checkout: Stripe.Checkout.Session, tx: Tx) {
  const email = checkout.customer_details?.email?.trim().toLowerCase();
  const subscriptionId = idOf(checkout.subscription);
  if (checkout.payment_status !== "paid" || checkout.metadata?.product !== "programme" || !email || !subscriptionId) return null;
  if (await tx.purchase.findUnique({ where: { stripeSessionId: checkout.id } })) return null;
  const state = await readSubscription(subscriptionId);
  const profile = readProfile(checkout.metadata.profile);
  const known = Object.keys(profile).length > 0;
  const user = await tx.user.upsert({ where: { email }, create: { email, profile }, update: known ? { profile } : {} });
  const now = new Date();
  const already = await tx.purchase.count({ where: { userId: user.id, status: "paid", cancelled: false, accessUntil: { gt: now } } });
  const purchase = await tx.purchase.create({
    data: {
      userId: user.id, stripeSessionId: checkout.id, subscriptionId, amount: checkout.amount_total ?? 0, currency: checkout.currency ?? "eur",
      termsAcceptedAt: new Date(checkout.metadata.termsAcceptedAt ?? now), ...state,
    },
  });
  return async () => {
    await sendWelcome(user.email, await createLoginLink(user.id, 24 * 60), euros(purchase.amount), purchase.accessUntil);
    if (already && process.env.ALERT_EMAIL) await sendEmail({ to: process.env.ALERT_EMAIL, subject: "Un élève a deux abonnements", text: `Le compte ${user.id} paie deux abonnements. Annule et rembourse le deuxième dans Stripe : ${subscriptionId}.` });
  };
}

/** Copies the state of a known subscription. The row is locked first, so the last event to write is also the last to read. */
async function syncSubscription(id: string | undefined, tx: Tx) {
  if (!id) return null;
  await tx.$queryRaw`SELECT 1 FROM "Purchase" WHERE "subscriptionId" = ${id} FOR UPDATE`;
  const purchase = await tx.purchase.findUnique({ where: { subscriptionId: id }, include: { user: true } });
  if (!purchase) return null;
  await tx.purchase.update({ where: { id: purchase.id }, data: await readSubscription(id, purchase.accessUntil) });
  return purchase;
}

/** Handles one Stripe event. Recorded with its effects in one transaction: a replay does nothing. */
export async function handleStripeEvent(event: Stripe.Event) {
  const notify = await db().$transaction(async (tx): Promise<(() => Promise<unknown>) | null> => {
    const { count } = await tx.stripeEvent.createMany({ data: [{ id: event.id }], skipDuplicates: true });
    if (!count) return null;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        return grantAccess(event.data.object, tx);
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object.id, tx);
        return null;
      case "invoice.paid":
        await syncSubscription(idOf(event.data.object.parent?.subscription_details?.subscription), tx);
        return null;
      case "invoice.payment_failed": {
        const { parent, hosted_invoice_url: url, billing_reason } = event.data.object;
        const user = (await syncSubscription(idOf(parent?.subscription_details?.subscription), tx))?.user;
        return user && url && billing_reason === "subscription_cycle" ? () => sendPaymentFailed(user.email, url) : null;
      }
      case "charge.refunded": {
        const { payment_intent, refunded } = event.data.object;
        const id = idOf(payment_intent);
        // A partial refund keeps the access open.
        const purchase = refunded && id ? await tx.purchase.findUnique({ where: { paymentIntent: id } }) : null;
        if (!purchase) return null;
        await tx.purchase.update({ where: { id: purchase.id }, data: { status: "refunded" } });
        // A closed access is never charged again.
        if (purchase.subscriptionId) await endSubscription(purchase.subscriptionId);
        return null;
      }
      default:
        return null;
    }
  }, { timeout: 20_000 });
  try {
    await notify?.();
  } catch (error) {
    // The access is open: the student can still ask for a login link.
    console.error("Email after a Stripe event failed:", error);
  }
}
