import type { Metadata } from "next";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, isValidSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { eventNames, type EventName } from "@/lib/validation";
import { login, logout } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const labels: Record<EventName, string> = {
  PageView: "Visites", TestStart: "Tests commencés", TestComplete: "Tests finis", BuyClick: "Clics sur acheter", Lead: "Emails",
};
const errors: Record<string, string> = { password: "Mot de passe incorrect.", limit: "Trop d'essais. Réessaie dans 15 minutes." };

export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!isValidSession(session, process.env.ADMIN_SECRET)) {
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

  const [totals, detail, leads] = await Promise.all([
    db().dailyCount.groupBy({ by: ["event"], _sum: { count: true } }),
    db().consentedEvent.groupBy({ by: ["utmCampaign", "utmContent", "event", "visitorId"] }),
    db().lead.findMany({ orderBy: { consentAt: "desc" } }),
  ]);
  const total = (e: EventName) => (e === "Lead" ? leads.length : (totals.find((t) => t.event === e)?._sum.count ?? 0));
  const ads = new Map<string, Record<EventName, number>>();
  for (const row of detail) {
    const name = [row.utmCampaign, row.utmContent].filter(Boolean).join(" / ") || "Sans publicité";
    const counts = ads.get(name) ?? { PageView: 0, TestStart: 0, TestComplete: 0, BuyClick: 0, Lead: 0 };
    counts[row.event as EventName]++;
    ads.set(name, counts);
  }

  return (
    <main className="band"><div className="in grid gap-10">
      <div className="flex items-center justify-between gap-4"><h1>Résultats</h1><form action={logout}><button className="link">Se déconnecter</button></form></div>
      <section>
        <h2 className="mb-2">Tout le monde</h2>
        <p className="mb-4 text-soft">Totaux anonymes : une personne qui revient compte plusieurs fois. « Emails » compte les adresses encore inscrites.</p>
        <dl className="grid grid-cols-2 gap-4 min-[761px]:grid-cols-5">
          {eventNames.map((e) => (
            <div key={e} className="sheet flex flex-col-reverse"><dt className="text-soft">{labels[e]}</dt><dd className="text-4xl font-bold" data-testid={`total-${e}`}>{total(e)}</dd></div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="mb-2">Par publicité</h2>
        <p className="mb-4 text-soft">Visiteurs uniques, seulement ceux qui ont accepté les cookies.</p>
        <div className="overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Campagne / publicité</th>{eventNames.map((e) => <th scope="col" key={e}>{e === "PageView" ? "Visiteurs" : labels[e]}</th>)}</tr></thead>
          <tbody>{[...ads].map(([name, counts]) => <tr key={name}><th scope="row">{name}</th>{eventNames.map((e) => <td key={e}>{counts[e]}</td>)}</tr>)}</tbody>
        </table></div>
      </section>
      <section>
        <h2 className="mb-4">Emails inscrits</h2>
        <div className="overflow-x-auto"><table className="table">
          <thead><tr><th scope="col">Email</th><th scope="col">Date</th><th scope="col">Estimation</th><th scope="col">Publicité</th></tr></thead>
          <tbody>{leads.map((l) => (
            <tr key={l.id}><td>{l.email}</td><td>{l.consentAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</td>
              <td>{l.scoreLow ? `${l.scoreLow} à ${l.scoreHigh}` : "Pas de test"}</td><td>{[l.utmCampaign, l.utmContent].filter(Boolean).join(" / ") || "Inconnue"}</td></tr>
          ))}</tbody>
        </table></div>
      </section>
    </div></main>
  );
}
