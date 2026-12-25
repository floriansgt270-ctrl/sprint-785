import { site } from "@/config/site";
import { pageHref } from "@/lib/api";
import { CookieSettings } from "./CookieBanner";

export function Footer() {
  return (
    <footer className="border-t border-line px-[max(5vw,16px)] pb-10 pt-7 text-sm text-soft">
      <div className="in">
        <nav aria-label="Pied de page" className="mb-3 flex flex-wrap gap-x-5 [&>*]:inline-flex [&>*]:min-h-11 [&>*]:items-center">
          {/* Always there: students keep their access when sales are paused. */}
          <a className="underline" href={pageHref("connexion")}>Espace élève</a>
          <a className="underline" href={pageHref("mentions-legales")}>Mentions légales</a>
          <a className="underline" href={pageHref("confidentialite")}>Confidentialité</a>
          <a className="underline" href={pageHref("cookies")}>Cookies</a>
          <a className="underline" href={pageHref("cgv")}>Conditions de vente</a>
          <a className="underline" href={pageHref("retractation")}>Se rétracter</a>
          <a className="underline" href={pageHref("resiliation")}>Résilier mon abonnement</a>
          <CookieSettings />
        </nav>
        <p>TOEIC® est une marque déposée d&apos;ETS. {site.name} est un outil indépendant, ni affilié à ETS ni approuvé par ETS.</p>
      </div>
    </footer>
  );
}
