import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { Footer } from "@/components/Footer";
import { site } from "@/config/site";
import { getViewer } from "@/lib/session";
import { salesOpen } from "@/lib/sales";

export const metadata: Metadata = { title: "Commander", robots: { index: false } };

export default async function Page() {
  const open = await salesOpen();
  const subscribed = Boolean((await getViewer())?.accessUntil);
  return (
    <>
      <main className="band"><div className="sheet mx-auto grid max-w-lg gap-5">
        <p><a className="underline" href="/#offre">Retour à l&apos;offre</a></p>
        <h1 className="!text-3xl">Ta commande</h1>
        {subscribed ? <p>Tu es déjà abonné. <a className="underline" href="/compte">Voir mon compte</a></p> : open ? (
          <>
            <div className="flex items-baseline justify-between gap-4 border-y border-line py-4 text-lg"><span>{site.name}, programme complet</span><b className="flex-none">{site.price} € par mois</b></div>
            <ul className="tick"><li>3 niveaux, 90 séances avec leçon et 4 examens blancs</li><li>Abonnement mensuel sans engagement : {site.price} € aujourd&apos;hui, puis {site.price} € chaque mois jusqu&apos;à ta résiliation</li><li>Tu résilies en ligne quand tu veux, et tu gardes l&apos;accès jusqu&apos;à la fin du mois payé</li><li>14 jours pour changer d&apos;avis, remboursement complet</li></ul>
            <CheckoutForm price={site.price} />
          </>
        ) : <p>Le programme n&apos;est pas encore ouvert. Laisse ton email sur la page d&apos;accueil et on te prévient.</p>}
      </div></main>
      <Footer />
    </>
  );
}
