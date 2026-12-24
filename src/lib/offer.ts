import { site } from "@/config/site";

export type Offer = { price: number; nextPrice: number | null; notice: string | null };

const parse = (value: string | undefined, name: string) => {
  if (!value) return null;
  // An offset is required, so that the switch never depends on the server's time zone.
  if (!/T.*(Z|[+-]\d\d:\d\d)$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`${name} must be an ISO 8601 date with an offset, e.g. 2027-02-01T00:00:00+01:00`);
  }
  return new Date(value);
};

/** The price is decided here, on the server. The browser only displays it. */
export function getOffer(now: Date, env: { LAUNCH_START?: string; LAUNCH_END?: string }): Offer {
  const { launch, standard } = site.prices;
  parse(env.LAUNCH_START, "LAUNCH_START");
  const end = parse(env.LAUNCH_END, "LAUNCH_END");
  if (end && now >= end) return { price: standard, nextPrice: null, notice: null };
  const date = end?.toLocaleString("fr-FR", {
    timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
  return {
    price: launch,
    nextPrice: standard,
    notice: date ? `Le prix passe à ${standard} € le ${date}.` : `Le prix passe à ${standard} € 30 jours après l'ouverture.`,
  };
}
