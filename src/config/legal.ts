// The seller's details come from the environment: the repository is public and these are personal.
const env = process.env;
const or = (value: string | undefined, label: string) => value?.trim() || `[À COMPLÉTER : ${label}]`;

export const legal = {
  name: or(env.LEGAL_NAME, "nom et prénom"),
  address: or(env.LEGAL_ADDRESS, "adresse"),
  siret: or(env.LEGAL_SIRET, "SIRET"),
  vat: or(env.LEGAL_VAT, "numéro de TVA ou mention de franchise"),
  email: or(env.LEGAL_EMAIL, "email de contact"),
  phone: or(env.LEGAL_PHONE, "téléphone"),
  /** Empty until the owner joins one: the pages then name none, and sales are not blocked. */
  mediator: env.LEGAL_MEDIATOR?.trim() ?? "",
  guarantee: or(env.LEGAL_GUARANTEE, "encadré officiel sur la garantie légale de conformité, à recopier du Code de la consommation"),
};

export const missingLegal = Object.values(legal).filter((v) => v.startsWith("[À COMPLÉTER")).map((v) => v.slice(15, -1));

/** Months after which an address or a finished account is deleted by the daily job. */
export const KEEP_MONTHS = 12;
