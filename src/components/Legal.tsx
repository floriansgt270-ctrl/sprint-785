import type { ReactNode } from "react";
import { KEEP_MONTHS, legal } from "@/config/legal";
import { site } from "@/config/site";
import { pageHref } from "@/lib/api";
import { Footer } from "./Footer";

// Drafts: the hosts' details were read on their own sites on 2026-12-24. A professional must review them before the site goes live.
export const legalPages: Record<"mentions-legales" | "confidentialite" | "cookies" | "cgv", { title: string; body: ReactNode }> = {
  "mentions-legales": {
    title: "Mentions légales",
    body: (
      <>
        <h2>Éditeur</h2>
        <p>{site.name} est édité par {legal.name}, entrepreneur individuel.</p>
        <p>Adresse : {legal.address}<br />SIRET : {legal.siret}<br />TVA : {legal.vat}<br />Email : {legal.email}<br />Téléphone : {legal.phone}</p>
        <p>Responsable de la publication : {legal.name}</p>
        <h2>Hébergeur</h2>
        <p>Railway Corporation, 548 Market St PMB 68956, San Francisco, California 94104, États-Unis. Contact : privacy@railway.com. Site : railway.com</p>
        {legal.mediator && <><h2>Médiateur de la consommation</h2><p>{legal.mediator}</p></>}
        <h2>Marques</h2>
        <p>TOEIC® est une marque déposée d&apos;ETS. {site.name} est un outil indépendant, ni affilié à ETS ni approuvé par ETS.</p>
      </>
    ),
  },
  confidentialite: {
    title: "Confidentialité",
    body: (
      <>
        <p>Responsable du traitement : {legal.name}, {legal.address}, {legal.email}.</p>
        <h2>Le mini-test</h2>
        <p>Tes réponses restent dans ton navigateur. Elles ne nous sont pas envoyées.</p>
        <h2>Si tu laisses ton email</h2>
        <p>On enregistre ton email, la date et le texte de ton accord, et ton estimation si tu as fini le test. Si tu as accepté les cookies, on ajoute la publicité qui t&apos;a amené ici.</p>
        <p>But : te prévenir à l&apos;ouverture du programme. Base légale : ton consentement. Durée : jusqu&apos;à ta désinscription, et au plus {KEEP_MONTHS} mois. La désinscription supprime ces données.</p>
        <h2>Si tu achètes le programme</h2>
        <p>On enregistre ton email, ton achat, tes points faibles du mini-test, ta date de test, tes réponses et tes résultats, pour te donner accès au programme et l&apos;adapter. Base légale : le contrat. Le paiement est traité par Stripe : on ne voit jamais ton numéro de carte.</p>
        <p>Les rappels par email sont envoyés si tu les demandes. Ton compte est gardé jusqu&apos;à ce que tu le supprimes, et au plus {KEEP_MONTHS} mois après la fin de ton accès. Les achats sont gardés le temps exigé par la loi pour la comptabilité.</p>
        <h2>Les statistiques</h2>
        <p>On compte le nombre total de visites, de tests et de clics par jour, sans identifiant. Si tu acceptes les cookies, on enregistre aussi un identifiant aléatoire et la publicité d&apos;origine, pendant 13 mois au plus.</p>
        <h2>Qui reçoit ces données</h2>
        <ul>
          <li>Hébergement du site et de la base : Railway Corporation (serveurs aux Pays-Bas)</li>
          <li>Envoi des emails : Resend (Plus Five Five, Inc.)</li>
          <li>Paiement : Stripe</li>
          <li>Meta, seulement si tu acceptes les cookies</li>
        </ul>
        <p>Railway et Resend sont des sociétés américaines : des données peuvent être traitées aux États-Unis. Leurs contrats prévoient pour cela le Data Privacy Framework ou les clauses contractuelles types de la Commission européenne. Stripe et Meta peuvent aussi traiter des données aux États-Unis, selon leurs politiques de confidentialité.</p>
        <h2>Tes droits</h2>
        <p>Depuis ton compte, tu peux télécharger tes données et supprimer ton compte. Tu peux aussi demander l&apos;accès, la correction, l&apos;export ou la suppression de tes données, et retirer ton accord, en écrivant à {legal.email}. Tu peux aussi saisir la <a href="https://www.cnil.fr/fr/plaintes">CNIL</a>.</p>
      </>
    ),
  },
  cgv: {
    title: "Conditions générales de vente",
    body: (
      <>
        <p>Version du 25 décembre 2026. Vendeur : {legal.name}, entrepreneur individuel, {legal.address}, SIRET {legal.siret}, {legal.email}.</p>
        <h2>Le programme</h2>
        <p>{site.name} est un programme en ligne de préparation au test TOEIC® Listening and Reading : un test de départ, trois niveaux (Les bases, Intermédiaire, Avancé) de 30 séances chacun, un test à la fin de chaque niveau, 4 examens blancs, leçons et corrections en français. Il ne comprend pas l&apos;inscription au test officiel. Aucun score n&apos;est garanti.</p>
        <p>Il faut un accès à internet, un navigateur récent (Safari, Chrome, Firefox ou Edge) et, pour le Listening, un appareil qui peut lire l&apos;anglais à voix haute.</p>
        <h2>Prix et paiement</h2>
        <p>Le prix en euros est affiché avant la commande. Il est de {site.price} € par mois. TVA : {legal.vat}. C&apos;est un abonnement mensuel sans engagement et sans durée fixée. Le premier mois est payé à la commande, puis le même montant est débité chaque mois à la même date, par Stripe, jusqu&apos;à la résiliation. Une facture est envoyée ou mise à disposition par Stripe.</p>
        <p>Si un paiement est refusé, l&apos;accès est mis en pause jusqu&apos;au paiement. Un email te donne le lien pour payer.</p>
        <h2>Accès</h2>
        <p>L&apos;accès s&apos;ouvre dès la confirmation du paiement et dure tant que l&apos;abonnement est payé. Il est personnel.</p>
        <h2>Résiliation</h2>
        <p>Tu peux résilier à tout moment, sans frais et sans donner de raison, sur la page <a href={pageHref("resiliation")}>Résilier mon abonnement</a> ou en écrivant à {legal.email}. Un email te confirme la résiliation. Rien n&apos;est plus débité, et tu gardes ton accès jusqu&apos;à la fin du mois déjà payé. Ce mois n&apos;est pas remboursé, sauf en cas de rétractation.</p>
        <h2>Droit de rétractation</h2>
        <p>Tu as 14 jours à partir de la commande de ton abonnement pour te rétracter, sans donner de raison, même si tu as commencé. Utilise la page <a href={pageHref("retractation")}>Se rétracter</a>, ou écris à {legal.email}. Tu es remboursé de la totalité, sur le même moyen de paiement, au plus tard 14 jours après ta demande. Ton abonnement est arrêté et ton accès est fermé.</p>
        <p>Modèle de demande : « Je vous notifie ma rétractation du contrat portant sur le programme {site.name}, commandé le [date]. Nom, adresse, date. »</p>
        <h2>Garantie légale de conformité</h2>
        <p>Si le programme ne marche pas comme prévu pendant ton accès, tu peux demander gratuitement sa mise en conformité. Si ce n&apos;est pas possible, tu peux demander une réduction du prix ou un remboursement.</p>
        <p className="whitespace-pre-line rounded-lg border border-line p-4">{legal.guarantee}</p>
        <h2>{legal.mediator ? "Réclamations et médiation" : "Réclamations"}</h2>
        <p>{legal.mediator ? <>Écris d&apos;abord à {legal.email}. Sans solution, tu peux saisir gratuitement le médiateur : {legal.mediator}.</> : <>Écris à {legal.email}.</>}</p>
        <p>Droit applicable : droit français.</p>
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
          <li><b>session</b> : ta connexion au programme, pendant 60 jours</li>
          <li><b>purchase-…</b> : évite de compter deux fois le même achat</li>
        </ul>
        <h2>Seulement avec ton accord</h2>
        <ul>
          <li><b>Identifiant de visite</b> : un nombre aléatoire, enregistré avec ton choix, et <b>utm</b>, la pub de ta visite, pour savoir quelles pubs marchent</li>
          <li><b>Pixel Meta</b> (cookies _fbp et _fbc) : informe Meta de ta visite, du début et de la fin du test, du clic sur l&apos;offre, de l&apos;inscription et de l&apos;achat. Ton email n&apos;est pas envoyé à Meta par ce site. Durée : 90 jours</li>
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
