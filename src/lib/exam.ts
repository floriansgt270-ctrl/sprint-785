export const LISTENING_MS = 45 * 60_000;
export const READING_MS = 75 * 60_000;
/** Lets an answer sent in the last second arrive. */
export const GRACE_MS = 5_000;

export type ExamTimes = {
  listeningStartedAt: Date;
  listeningEndedAt: Date | null;
  readingStartedAt: Date | null;
  finishedAt: Date | null;
};
export type Phase = "listening" | "break" | "reading" | "done";

/** The server's clock decides the phase: closing the page does not stop the time. */
export function examPhase(a: ExamTimes, now: Date): { phase: Phase; endsAt: number | null } {
  if (a.finishedAt) return { phase: "done", endsAt: null };
  if (a.readingStartedAt) {
    const endsAt = a.readingStartedAt.getTime() + READING_MS;
    return now.getTime() < endsAt + GRACE_MS ? { phase: "reading", endsAt } : { phase: "done", endsAt: null };
  }
  const endsAt = a.listeningStartedAt.getTime() + LISTENING_MS;
  return !a.listeningEndedAt && now.getTime() < endsAt + GRACE_MS ? { phase: "listening", endsAt } : { phase: "break", endsAt: null };
}

export const isListening = (part: number) => part <= 4;

/** Linear home-made estimate, not calibrated: ETS does not publish its conversion. */
export function estimateSection(right: number, total: number) {
  const middle = 5 + (right / total) * 490;
  const five = (x: number) => Math.min(495, Math.max(5, Math.round(x / 5) * 5));
  return { low: five(middle - 35), high: five(middle + 35) };
}
