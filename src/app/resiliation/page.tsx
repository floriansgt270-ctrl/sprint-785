import type { Metadata } from "next";
import { legal } from "@/config/legal";
import { site } from "@/config/site";
import { Footer } from "@/components/Footer";
import { frenchDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { getViewer } from "@/lib/session";
import { setCancellation } from "../compte/actions";

export const metadata: Metadata = { title: "Résilier mon abonnement", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  const viewer = await getViewer();
  const { etat } = await searchParams;
  const now = new Date();
  const purchases = viewer ? await db().purchase.findMany({
    where: { userId: viewer.user.id, status: "paid", subscriptionId: { not: null }, OR: [{ accessUntil: { gt: now } }, { cancelled: false }] },
    orderBy: { createdAt: "desc" },
  }) : [];
  return (
    <>
      <main className="band"><div className="sheet mx-auto grid max-w-lg gap-4">
        <h1 className="!text-3xl">Résilier mon abonnement</h1>
        {etat === "fait" && <p role="status" className="rounded-lg bg-tint p-4">Ton abonnement est résilié. Rien ne sera plus débité. Un email te le confirme.</p>}
        {etat === "reprise" && <p role="status" className="rounded-lg bg-tint p-4">Ton abonnement continue.</p>}
        {etat === "erreur" && <p role="alert">Ta demande n&apos;a pas pu être enregistrée. Réessaie dans un instant, ou écris à {legal.email}.</p>}
        <p>Tu peux résilier quand tu veux, sans frais et sans donner de raison. Tu gardes ton accès jusqu&apos;à la fin du mois déjà payé.</p>
        {!viewer ? <p><a className="btn" href="/connexion">Me connecter pour résilier</a><small className="mt-3 block">Tu peux aussi écrire à {legal.email}.</small></p>
          : purchases.length === 0 ? <p>Tu n&apos;as pas d&apos;abonnement en cours.</p>
          : purchases.map((p) => p.cancelled ? (
            <form key={p.id} action={setCancellation.bind(null, p.id, false)} className="grid gap-3">
              <p>Abonnement résilié. Ton accès reste ouvert jusqu&apos;au <b>{frenchDate(p.accessUntil)}</b>.</p>
              <button className="btn quiet justify-self-start">Reprendre mon abonnement à {site.price} € par mois</button>
            </form>
          ) : (
            <details key={p.id} className="!border-0"><summary className="btn quiet after:!content-none">Résilier mon abonnement</summary>
              <form action={setCancellation.bind(null, p.id, true)} className="mt-4 grid gap-3">
                <p>Abonnement du {frenchDate(p.createdAt)}, au nom du compte {viewer.user.email}. {p.accessUntil > now ? <>Dernier jour d&apos;accès : {frenchDate(p.accessUntil)}.</> : "Il s'arrête tout de suite."}</p>
                <button className="btn justify-self-start">Confirmer la résiliation</button>
              </form>
            </details>
          ))}
        <p><small>Tu t&apos;es abonné il y a moins de 14 jours ? Tu peux plutôt <a className="underline" href="/retractation">te rétracter</a> et être remboursé.</small></p>
      </div></main>
      <Footer />
    </>
  );
}
