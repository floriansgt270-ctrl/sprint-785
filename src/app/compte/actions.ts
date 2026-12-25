"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addDays, parisDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { sendCancelled, sendEmail, sendWithdrawal } from "@/lib/email";
import { endSubscription, euros } from "@/lib/purchase";
import { endSession, requireAccess, requireUser } from "@/lib/session";
import { stripe } from "@/lib/stripe";
import { withdrawable } from "@/lib/withdrawal";

export async function saveGoal(form: FormData) {
  const { user } = await requireAccess();
  const today = parisDay(new Date());
  const date = z.iso.date().safeParse(form.get("examDate"));
  const examDate = date.success ? new Date(date.data) : null;
  if (examDate && (examDate < today || examDate > addDays(today, 730))) redirect("/compte?etat=date");
  await db().user.update({ where: { id: user.id }, data: { examDate, reminders: form.get("reminders") === "on", onboardedAt: user.onboardedAt ?? new Date() } });
  redirect(user.onboardedAt ? "/compte?etat=enregistre" : "/programme");
}

export async function logOut() {
  await endSession();
  redirect("/connexion");
}

export async function deleteAccount(form: FormData) {
  const { user } = await requireUser();
  if (form.get("confirm") !== "on") redirect("/compte");
  // Nobody may be charged for an account that no longer exists: when Stripe does not answer, nothing is deleted.
  const purchases = await db().purchase.findMany({ where: { userId: user.id, subscriptionId: { not: null } } });
  const stopped = await Promise.all(purchases.map((p) => endSubscription(p.subscriptionId!))).then(() => true, () => false);
  if (!stopped) redirect("/compte?etat=suppression");
  await endSession();
  // Purchases stay, without the person, for the accounts.
  await db().user.delete({ where: { id: user.id } });
  redirect("/connexion?etat=supprime");
}

const alertOwner = (subject: string, text: string) =>
  process.env.ALERT_EMAIL ? sendEmail({ to: process.env.ALERT_EMAIL, subject, text }).catch(() => false) : false;

/** Cancels at the end of the month already paid, or takes that cancellation back. */
export async function setCancellation(purchaseId: string, cancel: boolean) {
  const { user } = await requireUser();
  const purchase = await db().purchase.findFirst({ where: { id: purchaseId, userId: user.id, status: "paid", cancelled: !cancel } });
  const open = purchase && purchase.accessUntil > new Date();
  if (!purchase?.subscriptionId || (!cancel && !open)) redirect("/resiliation");
  try {
    if (open) await stripe().subscriptions.update(purchase.subscriptionId, { cancel_at_period_end: cancel });
    else await endSubscription(purchase.subscriptionId);
    await db().purchase.update({ where: { id: purchase.id }, data: { cancelled: cancel, ...(cancel && { unpaidInvoiceUrl: null }) } });
  } catch (error) {
    console.error("Cancellation failed for purchase", purchase.id, error instanceof Error ? error.message : error);
    if (cancel) await alertOwner("Résiliation à faire à la main", `L'élève de l'achat ${purchase.id} a demandé à résilier, mais Stripe a refusé. Résilie ${purchase.subscriptionId} depuis Stripe.`);
    redirect("/resiliation?etat=erreur");
  }
  if (cancel) await sendCancelled(user.email, open ? purchase.accessUntil : null).catch(() => false);
  redirect(`/resiliation?etat=${cancel ? "fait" : "reprise"}`);
}

export async function withdraw(purchaseId: string) {
  const { user } = await requireUser();
  const purchase = await db().purchase.findFirst({ where: { id: purchaseId, userId: user.id } });
  const now = new Date();
  if (!purchase || !withdrawable(purchase, now)) redirect("/retractation");
  // The declaration is recorded first: it counts even if the refund has a problem.
  const { count } = await db().purchase.updateMany({ where: { id: purchase.id, status: "paid" }, data: { withdrawnAt: now, status: "refund_failed" } });
  if (count) {
    try {
      if (purchase.subscriptionId) await endSubscription(purchase.subscriptionId);
      await stripe().refunds.create({ payment_intent: purchase.paymentIntent! }, { idempotencyKey: `withdraw-${purchase.id}` });
      await db().purchase.update({ where: { id: purchase.id }, data: { status: "refunded" } });
    } catch (error) {
      console.error("Refund failed for purchase", purchase.id, error instanceof Error ? error.message : error);
      await alertOwner("Remboursement à faire à la main", `La rétractation ${purchase.id} est enregistrée, mais Stripe a refusé. Depuis Stripe, vérifie que l'abonnement ${purchase.subscriptionId} est annulé et rembourse le paiement.`);
    }
    await sendWithdrawal(user.email, euros(purchase.amount), now).catch(() => false);
  }
  redirect("/retractation?etat=fait");
}
