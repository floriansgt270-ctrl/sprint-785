import { z } from "zod";

const category = z.enum(["verbs", "linkers", "vocabulary", "forms", "reading", "listening"]);

const question = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  part: z.number().int().min(1).max(7),
  category,
  difficulty: z.number().int().min(1).max(3),
  text: z.string(),
  options: z.array(z.string().min(1)).min(3).max(4),
  answer: z.number().int().min(0),
  explanation: z.string().min(10),
  spoken: z.boolean().default(false),
  image: z.string().nullable().default(null),
  stimulus: z.string().nullable().default(null),
}).refine((q) => q.answer < q.options.length, "answer out of range")
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, "duplicate options")
  .refine((q) => q.part === 1 || q.text.length > 0, "missing text");

export const moduleSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  kind: z.enum(["unit", "exam", "placement", "check"]),
  level: z.number().int().min(1).max(3).default(2),
  category: category.nullable(),
  position: z.number().int().positive(),
  title: z.string().min(3),
  lesson: z.array(z.string()),
  stimuli: z.record(z.string(), z.object({ kind: z.enum(["text", "audio"]), text: z.string().min(20) })),
  questions: z.array(question).min(1),
}).superRefine((m, ctx) => {
  for (const q of m.questions) {
    if (q.stimulus && !m.stimuli[q.stimulus]) ctx.addIssue({ code: "custom", message: `${q.id}: unknown stimulus ${q.stimulus}` });
  }
  if (new Set(m.questions.map((q) => q.id)).size !== m.questions.length) ctx.addIssue({ code: "custom", message: "duplicate question ids" });
});
export type ContentModule = z.infer<typeof moduleSchema>;
