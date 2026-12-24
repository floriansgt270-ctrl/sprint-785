import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { Footer } from "@/components/Footer";
import { site } from "@/config/site";
import { salesOpen } from "@/lib/sales";

export const metadata: Metadata = { title: "Commander", robots: { index: false } };

export default async function Page() {
  const open = await salesOpen();
  return (
    <>
      <main className="band"><div className="sheet mx-auto grid max-w-lg gap-5">
        <p><a className="underline" href="/#offre">Retour à l&apos;offre</a></p>
        <h1 className="!text-3xl">Ta commande</h1>
        {open ? (
          <>
            <div className="flex items-baseline justify-between gap-4 border-y border-line py-4 text-lg"><span>{site.name}, programme de 30 jours</span><b className="flex-none">{site.price} €</b></div>
            <ul className="tick"><li>30 séances et 4 examens blancs</li><li>{site.accessMonths} mois d&apos;accès, un seul paiement, sans abonnement</li><li>14 jours pour changer d&apos;avis, remboursement complet</li></ul>
            <CheckoutForm price={site.price} />
          </>
        ) : <p>Le programme n&apos;est pas encore ouvert. Laisse ton email sur la page d&apos;accueil et on te prévient.</p>}
      </div></main>
      <Footer />
    </>
  );
}
