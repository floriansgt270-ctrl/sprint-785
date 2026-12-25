import type { Metadata } from "next";
import { Shell } from "@/components/student/Shell";
import { site } from "@/config/site";
import { frenchDate } from "@/lib/dates";
import { euros } from "@/lib/purchase";
import { requireUser } from "@/lib/session";
import { deleteAccount, logOut, saveGoal } from "./actions";

export const metadata: Metadata = { title: "Mon compte", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  const { user, accessUntil, purchase } = await requireUser();
  const { etat } = await searchParams;
  return (
    <Shell>
      <div className="grid gap-6">
        <h1>Mon compte</h1>
        <section className="sheet grid gap-2">
          <p>{user.email}</p>
          {accessUntil
            ? <p>{purchase?.cancelled ? <>Abonnement résilié. Accès jusqu&apos;au <b>{frenchDate(accessUntil)}</b>, rien ne sera débité ensuite.</> : <>Abonnement à {euros(purchase!.amount)} par mois. Prochain paiement le <b>{frenchDate(accessUntil)}</b>.</>} <a className="underline" href="/programme">Aller au programme</a></p>
            : purchase?.unpaidInvoiceUrl ? <p>Le paiement de ce mois n&apos;est pas passé : ton accès est en pause. <a className="underline" href={purchase.unpaidInvoiceUrl}>Payer ce mois</a></p>
            : <p>Tu n&apos;as pas d&apos;accès en cours à {site.name}. <a className="underline" href="/#offre">Voir l&apos;offre</a></p>}
          {(accessUntil || purchase?.unpaidInvoiceUrl) && <p><a className="underline" href="/resiliation">{purchase?.cancelled ? "Reprendre mon abonnement" : "Résilier mon abonnement"}</a></p>}
        </section>
        {accessUntil && (
          <form action={saveGoal} className="sheet grid gap-4">
            <h2 className="!text-2xl">Mon rythme</h2>
            {etat === "enregistre" && <p role="status">C&apos;est enregistré.</p>}
            {etat === "date" && <p role="alert">Choisis une date à venir.</p>}
            <label className="grid gap-1.5 font-semibold">Date du test<input className="input font-normal" type="date" name="examDate" defaultValue={user.examDate?.toISOString().slice(0, 10)} /></label>
            <label className="flex items-start gap-3"><input className="mt-1 size-5 accent-action" type="checkbox" name="reminders" defaultChecked={user.reminders} />Rappel par email les jours sans séance</label>
            <button className="btn justify-self-start">Enregistrer</button>
            {user.level && <p><a className="underline" href="/programme/niveau">Changer de niveau</a></p>}
          </form>
        )}
        <section className="sheet grid gap-3">
          <h2 className="!text-2xl">Mes données</h2>
          <p><a className="underline" href="/compte/export">Télécharger mes données</a></p>
          <p><a className="underline" href="/retractation">Me rétracter dans les 14 jours</a></p>
          {etat === "suppression" && <p role="alert">Ton abonnement n&apos;a pas pu être arrêté, donc rien n&apos;a été supprimé. Réessaie dans un instant.</p>}
          <details className="!border-0"><summary>Supprimer mon compte</summary>
            <form action={deleteAccount} className="grid gap-3">
              <p>Ton abonnement s&apos;arrête, et tes réponses et ton accès sont supprimés pour toujours, sans remboursement. Pour être remboursé, passe d&apos;abord par la rétractation.</p>
              <label className="flex items-center gap-3"><input type="checkbox" name="confirm" required className="size-5 accent-action" />Je veux supprimer mon compte.</label>
              <button className="btn quiet justify-self-start">Supprimer mon compte</button>
            </form>
          </details>
        </section>
        <form action={logOut}><button className="link">Se déconnecter</button></form>
      </div>
    </Shell>
  );
}
