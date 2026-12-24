import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { PurchaseTracker } from "@/components/PurchaseTracker";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Merci", robots: { index: false }, referrer: "no-referrer" };

// This page opens nothing: only the Stripe webhook creates the purchase shown here.
export default async function Page({ searchParams }: { searchParams: Promise<{ commande?: string }> }) {
  const { commande } = await searchParams;
  const purchase = commande ? await db().purchase.findUnique({ where: { stripeSessionId: String(commande) } }) : null;
  return (
    <main className="band"><div className="sheet mx-auto grid max-w-lg gap-4" role="status">
      {purchase ? (
        <>
          <PurchaseTracker orderId={purchase.id} amount={purchase.amount / 100} pixelId={process.env.META_PIXEL_ID || null} />
          <h1 className="!text-3xl">Paiement confirmé</h1>
          <p>Ouvre l&apos;email qu&apos;on vient de t&apos;envoyer : le lien te connecte à ton programme. Pense à regarder dans les spams.</p>
          <p>Rien reçu ? <a className="underline" href="/connexion">Demande un nouveau lien</a> avec l&apos;email utilisé pour payer.</p>
        </>
      ) : commande ? (
        <><AutoRefresh /><h1 className="!text-3xl">On vérifie ton paiement</h1><p>Cela prend quelques secondes. Tu recevras aussi un email dès que ton accès est ouvert.</p></>
      ) : <><h1 className="!text-3xl">Aucune commande ici</h1><a className="btn justify-self-start" href="/">Retour à l&apos;accueil</a></>}
    </div></main>
  );
}
