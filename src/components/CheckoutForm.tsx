"use client";
import { useState, type FormEvent } from "react";
import { pageHref, startCheckout } from "@/lib/api";
import { quizProfile } from "@/lib/plan";
import { quizStore } from "./quiz-store";

export function CheckoutForm({ price }: { price: number }) {
  const [status, setStatus] = useState<"idle" | "sending" | "closed" | "error">("idle");
  const quiz = quizStore.use();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("sending");
    const reply = await startCheckout({ terms: true, ...(quiz.done && { profile: quizProfile(quiz.answers) }) });
    if (typeof reply === "number") return setStatus(reply === 409 ? "closed" : "error");
    location.assign(reply.url);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <label className="flex items-start gap-3">
        <input className="mt-1 size-5 flex-none accent-action" type="checkbox" name="terms" required />
        <span>J&apos;accepte les <a className="underline" href={pageHref("cgv")} target="_blank">conditions de vente</a> et je demande l&apos;accès tout de suite, sans attendre la fin du délai de 14 jours.</span>
      </label>
      {status === "closed" && <p role="alert">Les ventes ne sont pas ouvertes pour le moment. Rien n&apos;a été débité.</p>}
      {status === "error" && <p role="alert">Le paiement n&apos;a pas pu s&apos;ouvrir. Rien n&apos;a été débité. Réessaie dans un instant.</p>}
      <button className="btn w-full text-[17px]" disabled={status === "sending"}>{status === "sending" ? "Ouverture du paiement…" : `Commander et payer ${price} € par mois`}</button>
      <small>{quiz.done ? "Ton programme commencera par les points faibles de ton mini-test. " : "Astuce : fais d'abord le mini-test gratuit, ton programme commencera par tes points faibles. "}Paiement sur la page sécurisée de Stripe.</small>
    </form>
  );
}
