export type Line = { speaker: "W" | "M"; text: string };

/** "W: Hello" lines become spoken parts. Without a prefix, the woman's voice reads. */
export const parseScript = (script: string): Line[] =>
  script.split("\n").filter((l) => l.trim()).map((l) => {
    const match = /^([WM])\d?:\s*(.+)$/.exec(l.trim());
    return match ? { speaker: match[1] as "W" | "M", text: match[2]! } : { speaker: "W", text: l.trim() };
  });

const male = /\b(male|daniel|george|david|mark|james|alex|fred|arthur|gordon|rishi|guy|ryan|aaron|oliver|thomas)\b/i;

function pickVoices() {
  const english = speechSynthesis.getVoices().filter((v) => v.lang.replace("_", "-").startsWith("en"));
  const man = english.find((v) => male.test(v.name) && !/female/i.test(v.name));
  const woman = english.find((v) => v !== man);
  return { W: woman ?? man, M: man ?? woman, same: !man || !woman };
}

export const canSpeak = () => typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";

// Raised by every start and stop: a reading that is no longer the current one must go quiet.
let current = 0;

/** Reads with the device's own voices. "stopped" means the page itself cut it short. */
export async function speak(lines: Line[], slow = false): Promise<"played" | "failed" | "stopped"> {
  if (!canSpeak()) return "failed";
  stopSpeaking();
  const mine = current;
  if (!speechSynthesis.getVoices().length) {
    await new Promise<void>((done) => {
      const timer = setTimeout(done, 1000);
      speechSynthesis.addEventListener("voiceschanged", () => { clearTimeout(timer); done(); }, { once: true });
    });
  }
  const voices = pickVoices();
  if (mine !== current) return "stopped";
  if (!voices.W) return "failed";
  for (const line of lines) {
    const ok = await new Promise<boolean>((done) => {
      const u = new SpeechSynthesisUtterance(line.text);
      u.voice = voices[line.speaker] ?? null;
      u.lang = u.voice?.lang ?? "en-US";
      u.rate = slow ? 0.8 : 0.95;
      if (voices.same && line.speaker === "M") u.pitch = 0.7;
      // Some Android phones never report the end: move on after a generous delay.
      const timer = setTimeout(() => done(true), 4000 + line.text.length * 150);
      const finish = (ok: boolean) => { clearTimeout(timer); done(ok); };
      u.onend = () => finish(true);
      u.onerror = () => finish(false);
      speechSynthesis.speak(u);
    });
    if (mine !== current) return "stopped";
    if (!ok) return "failed";
  }
  return "played";
}
export function stopSpeaking() {
  current++;
  if (canSpeak()) speechSynthesis.cancel();
}
