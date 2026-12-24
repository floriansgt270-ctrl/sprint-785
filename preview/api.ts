// Replaces src/lib/api.ts in the static preview: nothing leaves the browser.
export const sendEvent = () => {};
export const sendLead = async () => true;
export const leadDone = "Aperçu : ton email n'a pas été enregistré. Sur le vrai site, il le sera ici.";
export const pageHref = (slug: string) => `#${slug || "accueil"}`;
