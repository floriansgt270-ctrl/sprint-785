import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CookieBanner } from "../src/components/CookieBanner";
import { Landing } from "../src/components/Landing";
import { LegalPage, legalPages } from "../src/components/Legal";
import { getOffer } from "../src/lib/offer";

const isLegal = (slug: string): slug is keyof typeof legalPages => slug in legalPages;

function Preview() {
  const [slug, setSlug] = useState(location.hash.slice(1));
  useEffect(() => {
    const update = () => setSlug(location.hash.slice(1));
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  const legal = isLegal(slug);
  useEffect(() => {
    scrollTo(0, 0);
  }, [legal]);
  return (
    <>
      <p className="bg-tint px-4 py-2 text-center text-sm">Aperçu privé : aucun email ni aucune statistique n&apos;est enregistré.</p>
      {legal ? <LegalPage slug={slug} /> : <Landing offer={getOffer(new Date(), {})} />}
      <CookieBanner pixelId={null} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Preview />);
