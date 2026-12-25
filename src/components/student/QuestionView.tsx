"use client";
/* eslint-disable @next/next/no-img-element -- small local drawings */
import type { Ref } from "react";
import { imageSrc } from "@/lib/api";
import type { PlayerQuestion } from "@/lib/player-types";
import { Audio, spokenScript } from "./Audio";

type Props = {
  question: PlayerQuestion;
  chosen: number | null;
  /** Set after correction: the right option. */
  answer?: number;
  onChoose?: (option: number) => void;
  /** Exam only: which sounds were already played. */
  sound?: { played: ReadonlySet<string>; onStart: (id: string) => void };
  headingRef?: Ref<HTMLHeadingElement>;
  hideStimulus?: boolean;
};

const partHints: Record<number, string> = { 1: "Écoute les quatre phrases et choisis celle qui décrit l'image.", 2: "Écoute la question et choisis la bonne réponse." };

export function QuestionView({ question: q, chosen, answer, onChoose, sound, headingRef, hideStimulus }: Props) {
  const once = (id: string) => sound && { played: sound.played.has(id), onStart: () => sound.onStart(id) };
  const corrected = answer !== undefined;
  const showOptions = !q.spoken || corrected;
  const text = q.spoken && !corrected ? partHints[q.part] ?? "Écoute et réponds." : q.text || partHints[1]!;
  return (
    <div>
      {q.stimulus && !hideStimulus && (q.stimulus.kind === "text"
        ? <div lang="en" className="mb-4 whitespace-pre-line rounded-md bg-bg p-3.5">{q.stimulus.text}</div>
        : <>
            <Audio key={q.stimulus.id} script={q.stimulus.text} url={q.stimulus.audioUrl} slow={q.slow} once={once(q.stimulus.id)} />
            {corrected && <details className="mb-4"><summary>Lire le texte de l&apos;audio</summary><p lang="en" className="whitespace-pre-line">{q.stimulus.text}</p></details>}
          </>)}
      {q.image && <img src={imageSrc(q.image)} alt="Image à décrire. Les phrases sont lues à voix haute." className="mb-4 w-full max-w-md rounded-md border border-line" />}
      {q.spoken && <Audio key={q.id} script={spokenScript(q)} url={q.audioUrl} slow={q.slow} once={once(q.id)} />}
      <h2 ref={headingRef} tabIndex={-1} lang={q.spoken && !corrected ? "fr" : "en"} className="mb-4 !text-xl !font-normal !leading-snug !tracking-normal outline-none">
        {text.replace("___", "______")}
      </h2>
      <div lang="en" className="grid gap-2">
        {q.options.map((option, i) => (
          <button key={i} className={`option ${corrected ? (i === answer ? "good" : i === chosen ? "bad" : "") : ""}`}
            aria-pressed={chosen === i} disabled={!onChoose} onClick={() => onChoose?.(i)}>
            <span aria-hidden={showOptions}>{"ABCD"[i]}</span>
            {showOptions && (
              <span className="flex flex-1 flex-wrap justify-between gap-x-4">
                <span>{option}</span>
                {corrected && (i === answer || i === chosen) && <em lang="fr" className="not-italic">{i === answer ? "Bonne réponse" : "Ta réponse"}</em>}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
