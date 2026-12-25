import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, isValidSession } from "@/lib/admin-auth";
import { missingLegal } from "@/config/legal";
import { db } from "@/lib/db";
import { eventNames, type EventName } from "@/lib/validation";
import { euros } from "@/lib/purchase";
import { salesOpen } from "@/lib/sales";
import { login, logout, notifyLeads } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const labels: Record<EventName, string> = {
  PageView: "Visites", TestStart: "Tests commencés", TestComplete: "Tests finis", BuyClick: "Clics sur acheter", Lead: "Emails", Purchase: "Ventes",
};
const errors: Record<string, string> = { password: "Mot de passe incorrect.", limit: "Trop d'essais. Réessaie dans 15 minutes.", closed: "Les ventes ne sont pas ouvertes : aucun email envoyé." };

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const session = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!isValidSession(session, process.env.APP_SECRET)) {
    const error = errors[(await searchParams).error ?? ""];
    return (
      <main className="band">
        <form action={login} className="sheet mx-auto grid max-w-sm gap-4">
          <h1 className="!text-3xl">Admin</h1>
          <label className="grid gap-1.5 font-semibold">Mot de passe
            <input className="input font-normal" type="password" name="password" autoComplete="current-password" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="btn">Se connecter</button>
        </form>
      </main>
    );
  }

  const { error, sent } = await searchParams;
  const open = await salesOpen();
  const [totals, detail, leads, purchases, drafts] = await Promise.all([
    db().dailyCount.groupBy({ by: ["event"], _sum: { count: true } }),
    db().consentedEvent.groupBy({ by: ["utmCampaign", "utmContent", "event", "visitorId"] }),
    db().lead.findMany({ orderBy: { consentAt: "desc" } }),
    db().purchase.findMany({ orderBy: { createdAt: "desc" }, include: { user: true } }),
    db().question.count({ where: { status: "draft" } }),
  ]);
  const { RESEND_API_KEY, EMAIL_FROM, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SALES_OPEN } = process.env;
  const steps: [string, boolean, string][] = [
    ["Informations légales", !missingLegal.length, `Il manque : ${missingLegal.join(", ")}.`],
    ["Emails (Resend)", Boolean(RESEND_API_KEY && EMAIL_FROM), "Ajoute RESEND_API_KEY et EMAIL_FROM dans Railway. Sans eux, aucun email ne part."],
    ["Paiement (Stripe)", Boolean(STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET), "Ajoute STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET dans Railway."],
    ["Argent réel", Boolean(STRIPE_SECRET_KEY?.includes("_live_")), "Stripe n'est pas encore en mode réel : seules les cartes de test marchent."],
    ["Questions relues", !drafts, `Il reste ${drafts} questions à relire.`],
    ["Ventes ouvertes", SALES_OPEN === "true", "À faire en dernier : mets SALES_OPEN à true dans Railway."],
  ];
  const paid = purchases.filter((p) => p.status === "paid");
  const now = new Date();
  const running = paid.filter((p) => !p.cancelled && p.accessUntil > now);
  const state = (p: (typeof purchases)[number]) =>
    p.status === "refunded" ? "Remboursé" : p.status === "refund_failed" ? "À REMBOURSER À LA MAIN"
    : p.unpaidInvoiceUrl ? "Paiement refusé" : p.accessUntil <= now ? "Terminé" : p.cancelled ? "Résilié, accès encore ouvert" : "En cours";
  const waiting = leads.filter((l) => !l.notifiedAt).length;
  const total = (e: EventName) => (e === "Lead" ? leads.length : e === "Purchase" ? paid.length : (totals.find((t) => t.event === e)?._sum.count ?? 0));
  const ads = new Map<string, Record<EventName, number>>();
  for (const row of detail) {
    const name = [row.utmCampaign, row.utmContent].filter(Boolean).join(" / ") || "Sans publicité";
    const counts = ads.get(name) ?? { PageView: 0, TestStart: 0, TestComplete: 0, BuyClick: 0, Lead: 0, Purchase: 0 };
    counts[row.event as EventName]++;
    ads.set(name, counts);
  }

  return (
    <main className="band"><div className="in grid gap-10">
      <div className="flex items-center justify-between gap-4"><h1>Résultats</h1><form action={logout}><button className="link">Se déconnecter</button></form></div>
      {error && <p role="alert">{errors[error]}</p>}
      {sent && <p role="status">{sent} email(s) envoyé(s).</p>}
      <section className="sheet grid gap-3">
        <h2>Ouverture</h2>
        <p>Ventes : <b>{open ? "ouvertes" : "fermées"}</b>. Questions à relire : <b>{drafts}</b>. <a className="underline" href="/admin/contenu">Relire le contenu</a></p>
        <p>Abonnements en cours : <b>{running.length}</b>, soit <b>{euros(running.reduce((n, p) => n + p.amount, 0))}</b> par mois. Le total encaissé est dans Stripe.</p>
        <ul className="grid gap-2">{steps.map(([name, done, todo]) => (
          <li key={name}><b>{done ? "Fait" : "À faire"} : {name}.</b>{!done && ` ${todo}`}</li>
        ))}</ul>
        {open && waiting > 0 && (
          <form action={notifyLeads} className="grid gap-3">
            <label className="flex items-center gap-3"><input type="checkbox" required className="size-5 accent-action" />J&apos;envoie l&apos;email d&apos;ouverture à {waiting} inscrit(s).</label>
            <button className="btn justify-self-start">Prévenir les inscrits</button>
          </form>
        )}
      </section>
      <section>
        <h2 className="mb-2">Tout le monde</h2>
        <p className="mb-4 text-soft">Totaux anonymes : une personne qui revient compte plusieurs fois. « Emails » compte les adresses encore inscrites.</p>
        <dl className="grid grid-cols-2 gap-4 min-[761px]:grid-cols-6">
          {eventNames.map((e) => (
            <div key={e} className="sheet flex flex-col-reverse"><dt className="text-soft">{labels[e]}</dt><dd className="text-4xl font-bold" data-testid={`total-${e}`}>{total(e)}</dd></div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="mb-2">Par publicité</h2>
        <p className="mb-4 text-soft">Visiteurs uniques, seulement ceux qui ont accepté les cookies.</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau : Par publicité"><table className="table">
          <thead><tr><th scope="col">Campagne / publicité</th>{eventNames.map((e) => <th scope="col" key={e}>{e === "PageView" ? "Visiteurs" : labels[e]}</th>)}</tr></thead>
          <tbody>{[...ads].map(([name, counts]) => <tr key={name}><th scope="row">{name}</th>{eventNames.map((e) => <td key={e}>{counts[e]}</td>)}</tr>)}</tbody>
        </table></div>
      </section>
      <section>
        <h2 className="mb-4">Emails inscrits</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau : Emails inscrits"><table className="table">
          <thead><tr><th scope="col">Email</th><th scope="col">Date</th><th scope="col">Estimation</th><th scope="col">Publicité</th></tr></thead>
          <tbody>{leads.map((l) => (
            <tr key={l.id}><td>{l.email}</td><td>{l.consentAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</td>
              <td>{l.scoreLow ? `${l.scoreLow} à ${l.scoreHigh}` : "Pas de test"}</td><td>{[l.utmCampaign, l.utmContent].filter(Boolean).join(" / ") || "Inconnue"}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
      <section>
        <h2 className="mb-4">Ventes</h2>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tableau : Ventes"><table className="table">
          <thead><tr><th scope="col">Email</th><th scope="col">Date</th><th scope="col">Par mois</th><th scope="col">État</th></tr></thead>
          <tbody>{purchases.map((p) => (
            <tr key={p.id}><td>{p.user?.email ?? "Compte supprimé"}</td><td>{p.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</td><td>{euros(p.amount)}</td>
              <td>{state(p)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </div></main>
  );
}
