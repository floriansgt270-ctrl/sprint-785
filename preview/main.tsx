import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CookieBanner } from "../src/components/CookieBanner";
import { Landing } from "../src/components/Landing";
import { LegalPage, legalPages } from "../src/components/Legal";
import { Shell } from "../src/components/student/Shell";
import { onReload } from "./api";
import { Student } from "./student";

const isLegal = (slug: string): slug is keyof typeof legalPages => slug in legalPages;

function Preview() {
  const [slug, setSlug] = useState(location.hash.slice(1));
  const [version, setVersion] = useState(0);
  useEffect(() => onReload(() => setVersion((v) => v + 1)), []);
  useEffect(() => {
    const update = () => setSlug(location.hash.slice(1));
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  const student = slug.startsWith("programme");
  const server = slug === "compte" || slug === "retractation" || slug === "connexion";
  const home = !student && !server && !isLegal(slug);
  const page = home ? "home" : slug;
  useEffect(() => {
    if (page !== "home" || slug === "accueil") scrollTo(0, 0);
  }, [page, slug]);
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-5 bg-tint px-4 py-1 text-sm">
        <span>Aperçu privé</span>
        <a className="py-2.5 font-semibold underline" href="#accueil">Page d&apos;accueil</a>
        <a className="py-2.5 font-semibold underline" href="#programme">Espace élève</a>
      </div>
      {isLegal(slug) ? <LegalPage slug={slug} />
        : student ? <Student key={`${slug}-${version}`} slug={slug} />
        : server ? <Shell><div className="sheet"><h1 className="!text-3xl">Pas dans l&apos;aperçu</h1><p className="mt-3">Cette page a besoin du serveur : compte, connexion et remboursement. Elle existe sur le vrai site.</p></div></Shell>
        : <Landing open={false} />}
      {home && <CookieBanner pixelId={null} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
