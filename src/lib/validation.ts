import { z } from "zod";

export const eventNames = ["PageView", "TestStart", "TestComplete", "BuyClick", "Lead", "Purchase"] as const;
export type EventName = (typeof eventNames)[number];

const tag = z.string().trim().max(120).nullish().transform((v) => v || null);
const utm = z.object({ source: tag, campaign: tag, content: tag });
export type Utm = z.input<typeof utm>;

export const eventSchema = z.object({
  event: z.enum(eventNames),
  // Present only once the visitor has accepted cookies.
  consented: z.object({ visitorId: z.uuid(), utm }).optional(),
  // Already in the anonymous totals: the visit counted before consent was given.
  repeat: z.boolean().optional(),
});

export const leadSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  consent: z.literal(true),
  utm: utm.optional(),
  score: z.object({ low: z.number().int().min(5).max(495), high: z.number().int().min(5).max(495) }).optional(),
});

export type EventPayload = z.input<typeof eventSchema>;
export type LeadPayload = z.input<typeof leadSchema>;

const id = z.string().min(1).max(80);
const choice = z.number().int().min(0).max(3);
export const profileSchema = z.partialRecord(z.enum(["verbs", "linkers", "vocabulary", "forms", "reading"]), z.number().min(0).max(1));
export const checkoutSchema = z.object({ terms: z.literal(true), profile: profileSchema.optional() });
export const answerSchema = z.object({ runId: id, questionId: id, choice, durationMs: z.number().int().min(0).max(3600_000) });
export const examSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("answer"), attemptId: id, questionId: id, choice }),
  z.object({ action: z.enum(["endListening", "startReading", "finish"]), attemptId: id }),
]);
export type CheckoutPayload = z.input<typeof checkoutSchema>;
export type AnswerPayload = z.input<typeof answerSchema>;
export type ExamPayload = z.input<typeof examSchema>;
