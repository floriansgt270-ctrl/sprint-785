import { describe, expect, it } from "vitest";
import { questions } from "@/content/questions";
import { checkPassword, createSession, isValidSession } from "@/lib/admin-auth";
import { parseConsent } from "@/lib/consent";
import { getOffer } from "@/lib/offer";
import { buildPlan, categoryResults } from "@/lib/plan";
import { answer, expire, goBack, goForward, initialQuiz, parseQuiz, secondsLeft } from "@/lib/quiz-state";
import { createLimiter } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/request";
import { estimateReading } from "@/lib/score";
import { eventSchema, leadSchema } from "@/lib/validation";

const right = questions.map((q) => q.answer as number);
const wrong = right.map((a) => (a + 1) % 4);
const plan = (answers: (number | null)[]) => buildPlan(categoryResults(answers));

describe("questions", () => {
  it("has 3 per category and spreads the right answers", () => {
    for (const c of ["verbs", "linkers", "vocabulary", "forms", "reading"]) expect(questions.filter((q) => q.category === c)).toHaveLength(3);
    for (const i of [0, 1, 2, 3]) expect(questions.filter((q) => q.answer === i).length).toBeGreaterThanOrEqual(3);
  });
});

describe("score", () => {
  it("matches the mock-up", () => {
    expect(estimateReading(right)).toEqual({ low: 415, high: 495 });
    expect(estimateReading(wrong)).toEqual({ low: 15, high: 105 });
    expect(estimateReading(questions.map(() => 0))).toEqual({ low: 140, high: 230 });
    expect(estimateReading(right.map((a, i) => (i < 12 ? a : (a + 1) % 4)))).toEqual({ low: 325, high: 415 });
  });
});

describe("plan", () => {
  it("does not invent a weak point", () => {
    expect(plan(right)[0]!.title).toBe("Consolidation");
    expect(plan(wrong)[0]!.title).toBe("Les bases");
  });
  it("starts with the weakest category", () => {
    const answers = right.map((a, i) => (questions[i]!.category === "forms" ? (a + 1) % 4 : a));
    expect(plan(answers).map((w) => w.title)).toEqual(["Formes de mots", "Consolidation", "Listening", "Rythme du test"]);
  });
  it("does not call unanswered questions a weak point", () => {
    const answers = right.map((a, i) => (i < 12 ? a : null));
    expect(plan(answers)[0]!.title).toBe("Consolidation");
    expect(categoryResults(answers).find((r) => r.category === "reading")).toMatchObject({ missed: 3, wrong: 0 });
  });
});

describe("quiz", () => {
  it("starts the clock at the first answer and ends at zero", () => {
    expect(secondsLeft(initialQuiz, 5000)).toBe(300);
    const s = answer(initialQuiz, 1, 1000);
    expect(s).toMatchObject({ index: 1, startedAt: 1000, done: false });
    expect(expire(s, 300_999).done).toBe(false);
    expect(expire(s, 301_000).done).toBe(true);
    expect(answer(s, 2, 301_000).answers[1]).toBeNull();
  });
  it("goes back and forward without losing answers", () => {
    const s = answer(initialQuiz, 1, 1000);
    expect(goForward(s)).toBe(s);
    expect(goForward(goBack(s))).toEqual(s);
  });
  it("restores progress, and rejects damaged data", () => {
    const s = answer(initialQuiz, 1, 1000);
    expect(parseQuiz(JSON.stringify(s), 2000)).toEqual(s);
    expect(parseQuiz(JSON.stringify(s), 400_000).done).toBe(true);
    for (const bad of [null, "x", "{}", JSON.stringify({ ...s, index: 99 }), JSON.stringify({ ...s, answers: [9] })]) expect(parseQuiz(bad, 2000)).toEqual(initialQuiz);
  });
});

describe("offer", () => {
  const env = { LAUNCH_START: "2027-02-01T00:00:00+01:00", LAUNCH_END: "2027-03-03T00:00:00+01:00" };
  it("changes price exactly at LAUNCH_END", () => {
    expect(getOffer(new Date("2027-03-02T22:59:59Z"), env)).toMatchObject({ price: 19, nextPrice: 49, notice: expect.stringContaining("3 mars 2027") });
    expect(getOffer(new Date("2027-03-02T23:00:00Z"), env)).toEqual({ price: 49, nextPrice: null, notice: null });
  });
  it("announces the rule while there is no date, and refuses ambiguous dates", () => {
    expect(getOffer(new Date(), {}).notice).toContain("30 jours après l'ouverture");
    expect(() => getOffer(new Date(), { LAUNCH_END: "2027-03-03" })).toThrow();
  });
});

describe("security", () => {
  it("signs admin sessions", () => {
    const s = createSession("secret", 0);
    expect(isValidSession(s, "secret", 1000)).toBe(true);
    expect(isValidSession(s, "other", 1000)).toBe(false);
    expect(isValidSession(s, undefined, 1000)).toBe(false);
    expect(isValidSession(s, "secret", 13 * 3600_000)).toBe(false);
    expect(isValidSession(`9${s}`, "secret", 1000)).toBe(false);
    expect(checkPassword("", "")).toBe(false);
    expect(checkPassword("a", "a")).toBe(true);
  });
  it("limits, checks origin and validates", () => {
    const allow = createLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 0), allow("a", 0), allow("b", 0), allow("a", 1000)]).toEqual([true, true, false, true, true]);
    expect(isSameOrigin(new Headers({ origin: "https://a.fr", host: "a.fr" }))).toBe(true);
    expect(isSameOrigin(new Headers({ origin: "https://evil.fr", host: "a.fr" }))).toBe(false);
    expect(isSameOrigin(new Headers({ host: "a.fr" }))).toBe(false);
    expect(leadSchema.safeParse({ email: "a@b.fr", consent: false }).success).toBe(false);
    expect(leadSchema.parse({ email: " A@B.fr ", consent: true }).email).toBe("a@b.fr");
    expect(eventSchema.safeParse({ event: "Other" }).success).toBe(false);
  });
  it("asks for cookie consent again after six months", () => {
    const denied = JSON.stringify({ status: "denied", at: 1 });
    expect(parseConsent(denied, 1000).status).toBe("denied");
    expect(parseConsent(denied, 200 * 24 * 3600_000).status).toBe("unset");
  });
});
