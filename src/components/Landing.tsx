import { site } from "@/config/site";
import { pageHref } from "@/lib/api";
import { BuyButton } from "./BuyButton";
import { Footer } from "./Footer";
import { Quiz } from "./Quiz";
import { Result } from "./Result";

const faq = [
  ["Je débute, c'est pour moi ?", "Oui. Le niveau Les bases reprend l'anglais depuis « être » et « avoir ». Un test de départ choisit ton niveau, et tu peux en changer quand tu veux."],
  ["Et quand j'ai fini un niveau ?", "Tu passes un test de 30 questions. Si tu le réussis, tu commences le niveau suivant. Sinon, on te montre les séances à refaire."],
  ["Je passe le test dans moins de 30 jours, ça vaut le coup ?", "Oui si tu as au moins deux semaines. Tu peux faire deux séances par jour et garder les examens blancs pour la dernière semaine."],
  ["Vous garantissez un score ?", "Non. Le résultat dépend de ton niveau de départ et de ta régularité. Le mini-test te montre où travailler en priorité."],
  ["Comment résilier ?", "En ligne, depuis le lien en bas de page, quand tu veux et sans frais. Tu gardes ton accès jusqu'à la fin du mois déjà payé, puis plus rien n'est débité."],
  ["Et si je change d'avis ?", "Tu as 14 jours après l'achat pour te rétracter, depuis le lien en bas de page. Tu es remboursé en totalité."],
  ["Comment se passe le Listening ?", "Les dialogues sont lus par les voix anglaises de ton téléphone ou de ton ordinateur. Utilise Safari ou Chrome, et des écouteurs si tu peux."],
  ["Pourquoi 785 ?", "C'est le score total Listening et Reading qui correspond au niveau B2, demandé par de nombreuses écoles. Vérifie toujours le score exact exigé par la tienne."],
  ["Les questions viennent du vrai test ?", "Non, elles sont toutes originales, écrites pour travailler les mêmes compétences."],
];

export function Landing({ open }: { open: boolean }) {
  return (
    <>
      <a href="#offre" className="block bg-navy px-4 py-2.5 text-center text-[15px] text-white">
        {site.promo}{" "}
        <b>Le programme complet à {site.price} € par mois</b>
      </a>
      <header className="border-b border-line bg-surface px-[max(5vw,16px)] py-2.5">
        <div className="in flex items-center justify-between gap-3">
          <b className="flex-none text-[22px] tracking-[-0.02em]">{site.name}</b>
          <nav aria-label="Navigation" className="flex items-center gap-6 whitespace-nowrap font-medium max-[430px]:gap-4">
            <a className="py-2.5 max-[560px]:hidden" href="#methode">Méthode</a>
            <a className="py-2.5 max-[560px]:hidden" href="#offre">Tarif</a>
            {/* On the smallest phones, the same link is at the bottom of the page. */}
            {open && <a className="py-2.5 max-[379px]:hidden" href={pageHref("connexion")}>Connexion</a>}
            <a className="btn !min-h-11 !px-4.5 !py-2" href="#test">Test gratuit</a>
          </nav>
        </div>
      </header>
      <main>
        <section className="band">
          <div className="in two hero items-center">
            <div>
              <h1>Tu aurais combien en Reading au TOEIC aujourd&apos;hui ?</h1>
              <p className="my-4 max-w-[34ch] text-lg">15 questions, 5 minutes. Tu repars avec une estimation, tes points faibles et ton plan de révision.</p>
              <small>Gratuit, sans inscription. Le chrono démarre à ta première réponse.</small>
            </div>
            <Quiz />
          </div>
        </section>
        <Result />
        <section className="band bg-surface" id="methode">
          <div className="in">
            <h2>Des leçons à ton niveau, environ 20 minutes par jour</h2>
            <div className="mt-8 grid grid-cols-1 gap-[clamp(24px,4vw,52px)] min-[761px]:grid-cols-3">
              <div>
                <div className="pic days" aria-hidden="true">{[..."LMMJVSD"].map((d, i) => <i key={i} className={i < 4 ? "on" : ""}>{d}</i>)}</div>
                <h3>Une séance par jour</h3>
                <p className="mt-2 text-soft">Un test de départ choisit ton niveau. Ensuite, chaque séance contient une vraie leçon, puis 12 questions pour t&apos;entraîner.</p>
              </div>
              <div>
                <div className="pic" aria-hidden="true"><span><b lang="en">despite + nom</b><em>À revoir</em></span><span>Reposée dans 3 jours</span><u><i style={{ width: "60%" }} /></u></div>
                <h3>Tes erreurs reviennent</h3>
                <p className="mt-2 text-soft">Chaque question ratée est expliquée en français, puis reposée quelques jours plus tard.</p>
              </div>
              <div>
                <div className="pic" aria-hidden="true"><span><b>Examen blanc 2</b><em>2 h</em></span><span>Listening, 45 min</span><u><i style={{ width: "100%" }} /></u><span>Reading, 75 min</span><u><i style={{ width: "40%" }} /></u></div>
                <h3>4 examens blancs</h3>
                <p className="mt-2 text-soft">Fais-en un par semaine pendant un mois. Prévois 2 heures, Listening et Reading avec le chrono, pour connaître le rythme du jour J.</p>
              </div>
            </div>
          </div>
        </section>
        <section className="band bg-navy text-white" id="offre">
          <div className="in two items-center">
            <div>
              <h2>{site.offerTitle}</h2>
              <p className="mt-3">{site.offerIntro}</p>
              <p className="my-3.5 text-[clamp(56px,8vw,80px)] font-bold leading-none tracking-[-0.05em]">{site.price} €<span className="ml-2 text-2xl tracking-normal">par mois</span></p>
              <p className="mb-3 inline-block rounded-md bg-white px-2.5 py-1 text-[15px] font-semibold text-[#12213a]">Abonnement mensuel, sans engagement</p>
              <p>Accès à tout le programme tant que tu es abonné.<br />Tu résilies en ligne quand tu veux. 14 jours pour changer d&apos;avis.</p>
            </div>
            <div className="sheet">
              <h3>Dans le programme</h3>
              <ul className="tick mb-6 mt-4">
                <li>3 niveaux : Les bases, Intermédiaire, Avancé</li>
                <li>Un test de départ pour commencer au bon niveau</li>
                <li>90 séances d&apos;environ 20 minutes, avec une leçon complète et 12 questions</li>
                <li>Un test à la fin de chaque niveau</li>
                <li>4 examens blancs chronométrés, Listening et Reading</li>
                <li>Chaque erreur expliquée en français</li>
                <li>Accès sur téléphone et ordinateur</li>
              </ul>
              <BuyButton open={open} />
              <p className="mt-3"><small>{open ? "Paiement sécurisé par Stripe. Tu as 14 jours pour changer d'avis." : "Ouverture prochaine. Aucun paiement pour l'instant."}</small></p>
            </div>
          </div>
        </section>
        <section className="band bg-surface">
          <div className="in">
            <h2 className="mb-4">Avant de te lancer</h2>
            {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
