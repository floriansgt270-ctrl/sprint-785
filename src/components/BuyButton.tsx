"use client";
import { useRef, useState, type FormEvent } from "react";
import { leadDone, pageHref, sendLead } from "@/lib/api";
import { getConsent } from "@/lib/consent";
import { estimateReading } from "@/lib/score";
import { currentUtm, track } from "@/lib/tracking";
import { quizStore } from "./quiz-store";

export function BuyButton({ open: salesOpen }: { open: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const quiz = quizStore.use();

  function open() {
    track("BuyClick");
    if (salesOpen) return location.assign(pageHref("acheter"));
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setStatus("sending");
    const ok = await sendLead({
      email,
      consent: true,
      ...(getConsent().status === "granted" && { utm: currentUtm() }),
      ...(quiz.done && { score: estimateReading(quiz.answers) }),
    });
    setStatus(ok ? "done" : "error");
    if (ok) track("Lead");
  }

  return (
    <>
      <button className="btn w-full text-[17px]" onClick={open}>Je commence mon mois</button>
      <dialog ref={dialog} aria-labelledby="lead-title">
        <h3 id="lead-title">Le programme n&apos;est pas encore ouvert</h3>
        {status === "done" ? (
          <p className="my-4" role="status">{leadDone}</p>
        ) : (
          <form onSubmit={submit} className="mt-3 grid gap-4">
            <p>Rien n&apos;a été débité. Laisse ton email et on te prévient à l&apos;ouverture.</p>
            <label className="grid gap-1.5 font-semibold">
              Ton email
              <input className="input font-normal" type="email" name="email" autoComplete="email" required maxLength={254} />
            </label>
            <label className="flex items-start gap-3 text-[15px]">
              <input className="mt-1 size-5 flex-none accent-action" type="checkbox" name="consent" required />
              J&apos;accepte de recevoir un email à l&apos;ouverture du programme.
            </label>
            <small>
              {quiz.done ? "On garde ton email et ton estimation, rien d'autre sur ton test. " : ""}
              Tu peux te désinscrire à tout moment. <a className="underline" href={pageHref("confidentialite")}>Confidentialité</a>
            </small>
            {status === "error" && <p role="alert">L&apos;envoi n&apos;a pas marché. Vérifie ton email et réessaie.</p>}
            <button className="btn" disabled={status === "sending"}>{status === "sending" ? "Envoi…" : "Me prévenir"}</button>
          </form>
        )}
        <button className="link mt-3" onClick={() => dialog.current?.close()}>Fermer</button>
      </dialog>
    </>
  );
}
