import { z } from "zod";

export const eventNames = ["PageView", "TestStart", "TestComplete", "BuyClick", "Lead"] as const;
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
