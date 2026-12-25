import { lessonBlocks } from "@/components/Lesson";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { questions as quiz } from "@/content/questions";
import { moduleSchema } from "@/lib/content-schema";
import { addDays, addMonths, daysBetween, parisDay } from "@/lib/dates";
import { estimateSection, examPhase, LISTENING_MS, READING_MS } from "@/lib/exam";
import { checkedUnit, passed, placementLevel, placementProfile } from "@/lib/levels";
import { quizProfile } from "@/lib/plan";
import { nextReview } from "@/lib/reviews";
import { orderUnits, pace } from "@/lib/schedule";
import { parseScript, speak, stopSpeaking } from "@/lib/speech";
import { answerSchema, checkoutSchema, examSchema } from "@/lib/validation";
import { withdrawable } from "@/lib/withdrawal";

const d = (s: string) => new Date(s);

describe("dates", () => {
  it("uses the Paris day and survives clock changes", () => {
    expect(parisDay(d("2027-01-31T23:30:00Z"))).toEqual(d("2027-02-01"));
    expect(parisDay(d("2027-07-01T21:59:00Z"))).toEqual(d("2027-07-01"));
    expect(daysBetween(d("2027-03-27"), addDays(d("2027-03-27"), 3))).toBe(3);
  });
  it("adds months without skipping short ones", () => {
    expect(addMonths(d("2026-12-31T10:00:00Z"), 2)).toEqual(d("2027-02-28T10:00:00Z"));
    expect(addMonths(d("2027-01-15T10:00:00Z"), 2)).toEqual(d("2027-03-15T10:00:00Z"));
  });
  it("allows withdrawal until the end of the 14th day", () => {
    const p = { status: "paid", createdAt: d("2027-01-01T12:00:00Z") };
    expect(withdrawable(p, d("2027-01-15T22:59:00Z"))).toBe(true);
    expect(withdrawable(p, d("2027-01-15T23:01:00Z"))).toBe(false);
    expect(withdrawable({ ...p, status: "refunded" }, d("2027-01-02T00:00:00Z"))).toBe(false);
  });
});

describe("reviews", () => {
  const today = d("2027-01-10");
  it("comes back after 1, 3, 7 and 14 days, then leaves", () => {
    expect(nextReview(null, true, today)).toBe("none");
    let item = nextReview(null, false, today);
    const gaps: number[] = [];
    while (typeof item === "object") {
      gaps.push(daysBetween(today, item.dueOn));
      item = nextReview(item, true, today);
    }
    expect(gaps).toEqual([1, 3, 7, 14]);
    expect(item).toBe("learned");
    expect(nextReview({ step: 3 }, false, today)).toEqual({ step: 0, dueOn: d("2027-01-11") });
  });
});

describe("programme", () => {
  const units = ["verbs", "forms", "listening"].flatMap((category, c) => [1, 2, 3, 4].map((n) => ({ id: `${category}-${n}`, category, position: c * 10 + n })));
  it("puts the weak points first and keeps every unit once, in order", () => {
    const ordered = orderUnits(units, { forms: 1, verbs: 0 });
    expect(ordered[0]!.id).toBe("forms-1");
    expect(new Set(ordered).size).toBe(12);
    expect(ordered.filter((u) => u.category === "verbs").map((u) => u.id)).toEqual(["verbs-1", "verbs-2", "verbs-3", "verbs-4"]);
  });
  it("sets the pace from the exam date", () => {
    const today = d("2027-01-01");
    expect(pace(30, today, null)).toMatchObject({ perDay: 1, reachable: 30 });
    expect(pace(30, today, d("2027-01-16"))).toMatchObject({ days: 14, perDay: 2, reachable: 28 });
    expect(pace(30, today, d("2027-01-02"))).toMatchObject({ days: 0, reachable: 0 });
    expect(pace(0, today, null).reachable).toBe(0);
  });
  it("sends only measured categories", () => {
    expect(quizProfile(quiz.map(() => null))).toEqual({});
    expect(quizProfile(quiz.map((q) => (q.category === "verbs" ? (q.answer + 1) % 4 : null)))).toEqual({ verbs: 1 });
  });
});

describe("exam", () => {
  const start = d("2027-01-01T10:00:00Z");
  const at = (ms: number) => new Date(start.getTime() + ms);
  const a = { listeningStartedAt: start, listeningEndedAt: null, readingStartedAt: null, finishedAt: null };
  it("follows the server clock", () => {
    expect(examPhase(a, at(LISTENING_MS)).phase).toBe("listening");
    expect(examPhase(a, at(LISTENING_MS + 5000)).phase).toBe("break");
    expect(examPhase({ ...a, listeningEndedAt: at(1000) }, at(2000)).phase).toBe("break");
    const reading = { ...a, readingStartedAt: start };
    expect(examPhase(reading, at(READING_MS + 4999)).phase).toBe("reading");
    expect(examPhase(reading, at(READING_MS + 5000)).phase).toBe("done");
  });
  it("estimates within the scale", () => {
    expect(estimateSection(0, 100)).toEqual({ low: 5, high: 40 });
    expect(estimateSection(100, 100)).toEqual({ low: 460, high: 495 });
  });
});

describe("speech", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("reads speaker lines", () => {
    expect(parseScript("W: Hi: you\n\nM2: Yes\nNo prefix")).toEqual([{ speaker: "W", text: "Hi: you" }, { speaker: "M", text: "Yes" }, { speaker: "W", text: "No prefix" }]);
  });
  it("goes quiet when stopped, even if the browser reports a normal end", async () => {
    const said: { onend: () => void; onerror: () => void; text: string }[] = [];
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    vi.stubGlobal("speechSynthesis", { getVoices: () => [{ name: "Samantha", lang: "en-US" }], cancel: () => said.at(-1)?.onend(), speak: (u: (typeof said)[number]) => said.push(u) });
    const lines = parseScript("W: One\nM: Two");
    const stopped = speak(lines);
    stopSpeaking();
    expect(await stopped).toBe("stopped");
    expect(said).toHaveLength(1);
    const failed = speak(lines);
    said.at(-1)!.onerror();
    expect(await failed).toBe("failed");
  });
  it("reads more slowly for beginners", async () => {
    const rates: number[] = [];
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    vi.stubGlobal("speechSynthesis", { getVoices: () => [{ name: "Samantha", lang: "en-US" }], cancel: () => {}, speak: (u: { rate: number; onend: () => void }) => { rates.push(u.rate); u.onend(); } });
    await speak(parseScript("W: One"));
    await speak(parseScript("W: One"), true);
    expect(rates).toEqual([0.95, 0.8]);
  });
  it("says so when there is no English voice API", async () => {
    expect(await speak(parseScript("W: One"))).toBe("failed");
  });
});

describe("validation", () => {
  it("ignores a price sent by the browser and refuses missing terms", () => {
    expect(checkoutSchema.safeParse({ terms: false }).success).toBe(false);
    expect(checkoutSchema.parse({ terms: true, price: 1 })).toEqual({ terms: true });
    expect(checkoutSchema.safeParse({ terms: true, profile: { verbs: 9 } }).success).toBe(false);
    expect(answerSchema.safeParse({ runId: "a", questionId: "b", choice: 4, durationMs: 0 }).success).toBe(false);
    expect(examSchema.safeParse({ action: "answer", attemptId: "a" }).success).toBe(false);
  });
});

describe("levels", () => {
  const answers = (...right: number[]) => right.flatMap((n, i) => Array.from({ length: 8 }, (_, k) => ({ difficulty: i + 1, category: k < 4 ? "verbs" : "listening", correct: k < n })));
  it("starts at the level the answers show", () => {
    expect(placementLevel([])).toBe(1);
    expect(placementLevel(answers(5, 8, 8))).toBe(1);
    expect(placementLevel(answers(6, 5, 8))).toBe(2);
    expect(placementLevel(answers(8, 8, 3))).toBe(2);
    expect(placementLevel(answers(8, 6, 4))).toBe(3);
    expect(placementProfile(answers(4, 4, 4))).toEqual({ verbs: 0, listening: 1 });
  });
  it("passes a level with 80 %, and names the session to do again", () => {
    expect([passed(24, 30), passed(23, 30), passed(0, 0)]).toEqual([true, false, false]);
    expect(checkedUnit("check-2-verbs-1")).toBe("verbs-1");
  });
});

describe("lesson", () => {
  it("groups examples, lists and traps, and keeps plain lines as paragraphs", () => {
    expect(lessonBlocks(["# Titre", "Texte = simple.", "> I work. | Je travaille.", "> I worked. | J'ai travaillé.", "! I am agree. | I agree."])).toEqual([
      { kind: "title", rows: [["Titre"]] },
      { kind: "text", rows: [["Texte = simple."]] },
      { kind: "example", rows: [["I work.", "Je travaille."], ["I worked.", "J'ai travaillé."]] },
      { kind: "trap", rows: [["I am agree.", "I agree."]] },
    ]);
  });
});

// The paid questions are not in the repository: checked wherever they are present.
const hasContent = existsSync("content/units");
describe.skipIf(!hasContent)("content", () => {
  const load = (dir: string) => !hasContent ? [] : readdirSync(`content/${dir}`).map((f) => moduleSchema.parse(JSON.parse(readFileSync(`content/${dir}/${f}`, "utf8"))));
  const units = load("units"), exams = load("exams"), tests = load("tests");
  const all = [...units, ...exams, ...tests].flatMap((m) => m.questions);
  it("has 30 sessions of 12 questions a level and 4 exams with the real test's structure", () => {
    for (const level of [1, 2, 3]) expect(units.filter((u) => u.level === level), `level ${level}`).toHaveLength(30);
    for (const u of units) { expect(u.questions, u.id).toHaveLength(12); expect(u.lesson.length, u.id).toBeGreaterThan(0); }
    expect(exams).toHaveLength(4);
    for (const e of exams) expect([1, 2, 3, 4, 5, 6, 7].map((p) => e.questions.filter((q) => q.part === p).length)).toEqual([6, 25, 39, 30, 30, 16, 54]);
  });
  it("has full lessons and tests that match the sessions", () => {
    for (const u of units) {
      expect(u.lesson.join(" ").split(/\s+/).length, u.id).toBeGreaterThan(400);
      for (const { kind, rows } of lessonBlocks(u.lesson)) if (kind !== "text" && kind !== "title") for (const row of rows) expect(row.filter(Boolean), u.id).toHaveLength(2);
    }
    const placement = tests.find((t) => t.kind === "placement")!;
    expect([1, 2, 3].map((d) => placement.questions.filter((q) => q.difficulty === d).length)).toEqual([8, 8, 8]);
    for (const check of tests.filter((t) => t.kind === "check"))
      expect(check.questions.map((q) => checkedUnit(q.id)).sort()).toEqual(units.filter((u) => u.level === check.level).map((u) => u.id).sort());
  });
  it("has one possible answer, no repeated option, an explanation and its image", () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    for (const q of all) {
      expect(q.options.length, q.id).toBe(q.part === 2 ? 3 : 4);
      expect(new Set(q.options.map((o) => o.toLowerCase())).size, q.id).toBe(q.options.length);
      expect(q.answer, q.id).toBeLessThan(q.options.length);
      expect(q.explanation.length, q.id).toBeGreaterThan(9);
      if (q.part === 5) expect(q.text.split("___"), q.id).toHaveLength(2);
      if (q.image) expect(existsSync(`public/exams/${q.image}.svg`), q.image).toBe(true);
    }
  });
  it("does not repeat a question", () => {
    const seen = new Map<string, string>();
    for (const m of [...units, ...exams]) for (const q of m.questions) {
      const key = `${q.text}|${q.stimulus ? `${m.id}${q.stimulus}` : ""}|${q.options.toSorted().join("|")}`;
      expect(seen.get(key), `${q.id} repeats`).toBeUndefined();
      seen.set(key, q.id);
    }
  });
  it("spreads the right answers", () => {
    for (const m of [...units, ...exams]) {
      const four = m.questions.filter((q) => q.options.length === 4);
      for (const i of [0, 1, 2, 3]) expect(four.filter((q) => q.answer === i).length / Math.max(1, four.length), `${m.id} ${"ABCD"[i]}`).toBeLessThan(0.45);
    }
  });
});
