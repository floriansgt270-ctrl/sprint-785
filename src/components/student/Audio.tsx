"use client";
import { useEffect, useState } from "react";
import { parseScript, speak, stopSpeaking } from "@/lib/speech";

type Props = {
  script: string;
  url: string | null;
  slow: boolean;
  /** In an exam the sound plays once. The runner remembers it, since this component comes and goes. */
  once?: { played: boolean; onStart: () => void };
};

/** Plays a recording when there is one, otherwise the device's own English voices. */
export function Audio({ script, url, slow, once }: Props) {
  const [state, setState] = useState<"ready" | "playing" | "played" | "failed">("ready");
  useEffect(() => stopSpeaking, []);

  async function play() {
    setState("playing");
    once?.onStart();
    const outcome = await speak(parseScript(script), slow);
    setState(outcome === "failed" ? "failed" : "played");
  }

  const done = state === "played" || (state === "ready" && once?.played);
  if (url) return <audio className="mb-4 w-full" src={url} controls preload="none" />;
  return (
    <div className="mb-4 grid gap-3">
      <button className="btn quiet justify-self-start" onClick={play} disabled={state === "playing" || (!!once && done)}>
        {state === "playing" ? "Lecture en cours…" : done ? (once ? "Déjà écouté" : "Réécouter") : "Écouter"}
      </button>
      {state === "failed" && (
        <div role="alert" className="grid gap-2">
          <p>Le son n&apos;a pas pu être lu. Ouvre cette page dans Safari ou Chrome plutôt que dans Instagram. Voici le texte en attendant :</p>
          <p lang="en" className="whitespace-pre-line rounded-md bg-bg p-3.5">{script}</p>
        </div>
      )}
    </div>
  );
}

const letters = "ABCD";
/** What is read aloud for a part 1 or 2 question. */
export const spokenScript = (q: { text: string; options: string[] }) =>
  [q.text && `W: ${q.text}`, ...q.options.map((o, i) => `M: ${letters[i]}. ${o}`)].filter(Boolean).join("\n");
