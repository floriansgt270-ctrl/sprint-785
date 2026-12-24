import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Footer } from "@/components/Footer";
import { getViewer } from "@/lib/session";
import { requestLink } from "./actions";

export const metadata: Metadata = { title: "Connexion", robots: { index: false } };

const messages: Record<string, string> = {
  invalide: "Cet email ne semble pas correct.",
  limite: "Trop de demandes. Réessaie dans 15 minutes.",
  supprime: "Ton compte et tes réponses sont supprimés.",
  expire: "Ce lien a expiré ou a déjà servi. Demande un nouveau lien.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  if (await getViewer()) redirect("/programme");
  const { etat = "" } = await searchParams;
  return (
    <>
      <main className="band">
        <form action={requestLink} className="sheet mx-auto grid max-w-md gap-4">
          <h1 className="!text-3xl">Connexion</h1>
          {etat === "envoye"
            ? <p role="status">Si un compte existe avec cet email, tu vas recevoir un lien. Il marche une seule fois, pendant 20 minutes.</p>
            : <p>Entre l&apos;email utilisé pour payer. On t&apos;envoie un lien, sans mot de passe.</p>}
          {messages[etat] && <p role="alert">{messages[etat]}</p>}
          <label className="grid gap-1.5 font-semibold">Ton email<input className="input font-normal" type="email" name="email" autoComplete="email" required /></label>
          <button className="btn">Recevoir mon lien</button>
        </form>
      </main>
      <Footer />
    </>
  );
}
