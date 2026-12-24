import type { ReactNode } from "react";
import { site } from "@/config/site";
import { pageHref } from "@/lib/api";
import { Footer } from "./Footer";

// Drafts. A professional must review them before the site goes live.
export const legalPages: Record<"mentions-legales" | "confidentialite" | "cookies", { title: string; body: ReactNode }> = {
  "mentions-legales": {
    title: "Mentions légales",
    body: (
      <>
        <h2>Éditeur</h2>
        <p>{site.name} est édité par [À COMPLÉTER : nom et prénom], entrepreneur individuel.</p>
        <p>Adresse : [À COMPLÉTER]<br />SIRET : [À COMPLÉTER]<br />TVA : [À COMPLÉTER : numéro ou mention de franchise]<br />Email : [À COMPLÉTER]<br />Téléphone : [À COMPLÉTER]</p>
        <p>Responsable de la publication : [À COMPLÉTER]</p>
        <h2>Hébergeur</h2>
        <p>[À COMPLÉTER : nom, adresse et téléphone de l&apos;hébergeur]</p>
        <h2>Médiateur de la consommation</h2>
        <p>[À COMPLÉTER avant l&apos;ouverture des ventes]</p>
        <h2>Marques</h2>
        <p>TOEIC® est une marque déposée d&apos;ETS. {site.name} est un outil indépendant, ni affilié à ETS ni approuvé par ETS.</p>
      </>
    ),
  },
  confidentialite: {
    title: "Confidentialité",
    body: (
      <>
        <p>Responsable du traitement : [À COMPLÉTER : nom, adresse, email].</p>
        <h2>Le mini-test</h2>
        <p>Tes réponses restent dans ton navigateur. Elles ne nous sont pas envoyées.</p>
        <h2>Si tu laisses ton email</h2>
        <p>On enregistre ton email, la date et le texte de ton accord, et ton estimation si tu as fini le test. Si tu as accepté les cookies, on ajoute la publicité qui t&apos;a amené ici.</p>
        <p>But : te prévenir à l&apos;ouverture du programme. Base légale : ton consentement. Durée : jusqu&apos;à ta désinscription, et au plus [À COMPLÉTER] mois. La désinscription supprime ces données.</p>
        <h2>Les statistiques</h2>
        <p>On compte le nombre total de visites, de tests et de clics par jour, sans identifiant. Si tu acceptes les cookies, on enregistre aussi un identifiant aléatoire et la publicité d&apos;origine, pendant 13 mois au plus.</p>
        <h2>Qui reçoit ces données</h2>
        <ul>
          <li>Hébergement du site et de la base : [À COMPLÉTER]</li>
          <li>Envoi des emails : [À COMPLÉTER]</li>
          <li>Meta, seulement si tu acceptes les cookies</li>
        </ul>
        <p>Transferts hors de l&apos;Union européenne et garanties : [À COMPLÉTER].</p>
        <h2>Tes droits</h2>
        <p>Tu peux demander l&apos;accès, la correction, l&apos;export ou la suppression de tes données, et retirer ton accord, en écrivant à [À COMPLÉTER : email]. Tu peux aussi saisir la <a href="https://www.cnil.fr/fr/plaintes">CNIL</a>.</p>
      </>
    ),
  },
  cookies: {
    title: "Cookies",
    body: (
      <>
        <p>Refuser ne change rien au mini-test. Tu peux changer d&apos;avis avec « Gérer les cookies », en bas de chaque page.</p>
        <h2>Toujours présents</h2>
        <p>Ils servent seulement au fonctionnement du site et restent dans ton navigateur :</p>
        <ul>
          <li><b>quiz-v1</b> : ta progression dans le mini-test</li>
          <li><b>consent</b> : ton choix sur les cookies, redemandé après 6 mois</li>
        </ul>
        <h2>Seulement avec ton accord</h2>
        <ul>
          <li><b>Identifiant de visite</b> : un nombre aléatoire, enregistré avec ton choix, pour savoir quelles pubs marchent</li>
          <li><b>Pixel Meta</b> (cookies _fbp et _fbc) : informe Meta de ta visite, du début et de la fin du test, du clic sur l&apos;offre et de l&apos;inscription. Ton email n&apos;est pas envoyé à Meta par ce site. Durée : [À COMPLÉTER et vérifier chez Meta]</li>
        </ul>
      </>
    ),
  },
};

export function LegalPage({ slug }: { slug: keyof typeof legalPages }) {
  const page = legalPages[slug];
  return (
    <>
      <main className="band bg-surface">
        <div className="in prose">
          <p><a href={pageHref("")}>Retour à l&apos;accueil</a></p>
          <h1>{page.title}</h1>
          {page.body}
        </div>
      </main>
      <Footer />
    </>
  );
}
