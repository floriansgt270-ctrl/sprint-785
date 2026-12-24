import type { EventPayload, LeadPayload } from "./validation";

// Everything the pages send to the server goes through here. The static preview
// replaces this file with preview/api.ts.
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true });

export const sendEvent = (payload: EventPayload) => void post("/api/events", payload).catch(() => {});

export async function sendLead(payload: LeadPayload) {
  try {
    return (await post("/api/leads", payload)).ok;
  } catch {
    return false;
  }
}

export const leadDone = "C'est noté. Tu recevras un email à l'ouverture du programme.";
export const pageHref = (slug: string) => `/${slug}`;
