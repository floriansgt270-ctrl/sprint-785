import type { AnswerResult } from "./player-types";
import type { AnswerPayload, CheckoutPayload, EventPayload, ExamPayload, LeadPayload } from "./validation";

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

/** The parsed answer, or the status when the server refuses (0 when it cannot be reached). */
async function call<T>(url: string, body: unknown): Promise<T | number> {
  try {
    const response = await post(url, body);
    return response.ok ? ((await response.json()) as T) : response.status;
  } catch {
    return 0;
  }
}
export const startCheckout = (payload: CheckoutPayload) => call<{ url: string }>("/api/checkout", payload);
export const sendAnswer = (payload: AnswerPayload) => call<AnswerResult>("/api/answer", payload);
export type ExamState = { phase: "listening" | "break" | "reading" | "done"; endsAt: number | null; now: number };
export const sendExam = (payload: ExamPayload) => call<ExamState>("/api/exam", payload);

export const leadDone = "C'est noté. Tu recevras un email à l'ouverture du programme.";
export const pageHref = (slug: string) => `/${slug}`;
export const imageSrc = (name: string) => `/exams/${name}.svg`;
/** From the top: a browser otherwise comes back to the same place in what is now another page. */
export const reloadPage = () => { window.scrollTo(0, 0); location.reload(); };
