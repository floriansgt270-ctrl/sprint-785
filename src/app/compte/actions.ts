"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addDays, parisDay } from "@/lib/dates";
import { db } from "@/lib/db";
import { sendEmail, sendWithdrawal } from "@/lib/email";
import { euros } from "@/lib/purchase";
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
  await endSession();
  // Purchases stay, without the person, for the accounts.
  await db().user.delete({ where: { id: user.id } });
  redirect("/connexion?etat=supprime");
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
      await stripe().refunds.create({ payment_intent: purchase.paymentIntent! }, { idempotencyKey: `withdraw-${purchase.id}` });
      await db().purchase.update({ where: { id: purchase.id }, data: { status: "refunded" } });
    } catch (error) {
      console.error("Refund failed for purchase", purchase.id, error instanceof Error ? error.message : error);
      if (process.env.ALERT_EMAIL) await sendEmail({ to: process.env.ALERT_EMAIL, subject: "Remboursement à faire à la main", text: `La rétractation ${purchase.id} est enregistrée, mais Stripe a refusé le remboursement. Fais-le depuis Stripe.` }).catch(() => false);
    }
    await sendWithdrawal(user.email, euros(purchase.amount), now).catch(() => false);
  }
  redirect("/retractation?etat=fait");
}
