import { sendEvent } from "./api";
import { getConsent } from "./consent";
import type { EventName, Utm } from "./validation";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: Fbq; queue: unknown[][]; loaded: boolean; version: string; push: Fbq };
declare global {
  interface Window { fbq?: Fbq; _fbq?: Fbq }
}

/** The ad of this visit. Called only after consent: it is then remembered until the tab closes. */
export function currentUtm(): Utm {
  const p = new URLSearchParams(location.search);
  const utm = { source: p.get("utm_source"), campaign: p.get("utm_campaign"), content: p.get("utm_content") };
  try {
    if (utm.source || utm.campaign || utm.content) sessionStorage.setItem("utm", JSON.stringify(utm));
    else return (JSON.parse(sessionStorage.getItem("utm") ?? "null") as Utm | null) ?? utm;
  } catch {}
  return utm;
}

const standard: EventName[] = ["PageView", "Lead"];

/** Anonymous total for everyone; per-ad detail and Meta only after consent. */
export function track(event: EventName, repeat = false) {
  const consent = getConsent();
  const granted = consent.status === "granted";
  sendEvent({ event, ...(repeat && { repeat }), ...(granted && { consented: { visitorId: consent.visitorId, utm: currentUtm() } }) });
  if (granted) window.fbq?.(standard.includes(event) ? "track" : "trackCustom", event);
}

export function loadPixel(id: string) {
  if (window.fbq) return;
  const fbq = ((...args: unknown[]) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args))) as Fbq;
  Object.assign(fbq, { queue: [], loaded: true, version: "2.0", push: fbq });
  window.fbq = window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.append(script);
  fbq("init", id);
}

export function clearPixelCookies() {
  for (const name of ["_fbp", "_fbc"]) {
    const parts = location.hostname.split(".");
    document.cookie = `${name}=; Max-Age=0; path=/`;
    for (let i = 0; i < parts.length - 1; i++) document.cookie = `${name}=; Max-Age=0; path=/; domain=.${parts.slice(i).join(".")}`;
  }
}

/** Once per order, whatever the number of reloads. The order number lets Meta drop a duplicate. */
export function trackPurchase(orderId: string, amount: number, pixelId: string | null) {
  const key = `purchase-${orderId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {}
  const consent = getConsent();
  sendEvent({ event: "Purchase", ...(consent.status === "granted" && { consented: { visitorId: consent.visitorId, utm: currentUtm() } }) });
  if (consent.status !== "granted" || !pixelId) return;
  loadPixel(pixelId);
  window.fbq?.("track", "Purchase", { value: amount, currency: "EUR" }, { eventID: orderId });
}
