import type { Metadata } from "next";
import { legal } from "@/config/legal";
import { Footer } from "@/components/Footer";
import { frenchDate, addDays } from "@/lib/dates";
import { db } from "@/lib/db";
import { euros } from "@/lib/purchase";
import { getViewer } from "@/lib/session";
import { WITHDRAWAL_DAYS, withdrawable } from "@/lib/withdrawal";
import { withdraw } from "../compte/actions";

export const metadata: Metadata = { title: "Se rétracter", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  const viewer = await getViewer();
  const { etat } = await searchParams;
  const purchases = viewer ? await db().purchase.findMany({ where: { userId: viewer.user.id }, orderBy: { createdAt: "desc" } }) : [];
  const now = new Date();
  const open = purchases.filter((p) => withdrawable(p, now));
  return (
    <>
      <main className="band"><div className="sheet mx-auto grid max-w-lg gap-4">
        <h1 className="!text-3xl">Se rétracter</h1>
        {etat === "fait" && <p role="status" className="rounded-lg bg-tint p-4">Ta rétractation est enregistrée. Un email te la confirme, et ton paiement est remboursé sur le même moyen de paiement.</p>}
        <p>Tu as {WITHDRAWAL_DAYS} jours après le début de ton abonnement pour changer d&apos;avis, sans donner de raison. Tu es remboursé en totalité ton abonnement s&apos;arrête et ton accès est fermé.</p>
        {!viewer ? <p><a className="btn" href="/connexion">Me connecter pour me rétracter</a><small className="mt-3 block">Tu peux aussi écrire à {legal.email}.</small></p>
          : open.length === 0 ? <p>Aucun achat ne peut être annulé ici.</p>
          : open.map((p) => (
            <details key={p.id} className="!border-0"><summary className="btn quiet after:!content-none">Renoncer au contrat ici</summary>
              <form action={withdraw.bind(null, p.id)} className="mt-4 grid gap-3">
                <p>Achat du {frenchDate(p.createdAt)}, {euros(p.amount)}, au nom du compte {viewer.user.email}. Dernier jour : {frenchDate(addDays(p.createdAt, WITHDRAWAL_DAYS))}.</p>
                <p>La confirmation sera envoyée à cette adresse.</p>
                <button className="btn justify-self-start">Confirmer la rétractation</button>
              </form>
            </details>
          ))}
      </div></main>
      <Footer />
    </>
  );
}
