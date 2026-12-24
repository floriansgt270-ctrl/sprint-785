import { createPersisted } from "./persisted";

/** "loading" is the server's value: the banner waits for the browser's real one. */
export type Consent = { status: "loading" | "unset" | "denied" } | { status: "granted"; visitorId: string };
type Saved = Consent & { at?: number };

const SIX_MONTHS = 182 * 24 * 3600_000;

export function parseConsent(raw: string | null, now: number): Saved {
  try {
    const c = JSON.parse(raw ?? "null") as Saved | null;
    const fresh = !!c?.at && now - c.at < SIX_MONTHS;
    if (fresh && c.status === "denied") return c;
    if (fresh && c.status === "granted" && typeof c.visitorId === "string") return c;
  } catch {}
  return { status: "unset" };
}

const store = createPersisted<Saved>("consent", { status: "loading" }, (raw) => parseConsent(raw, Date.now()));

export const useConsent = (): Consent => store.use();
export const getConsent = (): Consent => store.get();
export const denyConsent = () => store.set({ status: "denied", at: Date.now() });
export const resetConsent = () => store.set({ status: "unset" });
export function grantConsent() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  const visitorId = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  store.set({ status: "granted", visitorId, at: Date.now() });
}
