"use client";
import { useEffect, useRef, useState } from "react";
import { reloadPage, sendExam, type ExamState } from "@/lib/api";
import { isListening } from "@/lib/exam";
import type { PlayerQuestion } from "@/lib/player-types";
import { stopSpeaking } from "@/lib/speech";
import { QuestionView } from "./QuestionView";

type Props = { attemptId: string; title: string; questions: PlayerQuestion[]; answers: Record<string, number>; initial: ExamState };

const partNames: Record<number, string> = { 1: "Photographs", 2: "Question-Response", 3: "Conversations", 4: "Talks", 5: "Incomplete Sentences", 6: "Text Completion", 7: "Reading Comprehension" };

/** As on paper: questions about the same document or recording share a page. */
function toPages(section: PlayerQuestion[]) {
  const pages: PlayerQuestion[][] = [];
  for (const q of section) {
    const last = pages.at(-1);
    if (q.stimulus && last?.[0]!.stimulus?.id === q.stimulus.id) last.push(q);
    else pages.push([q]);
  }
  return pages;
}
const sectionOf = (questions: PlayerQuestion[], phase: ExamState["phase"]) => questions.filter((q) => isListening(q.part) === (phase === "listening"));

export function ExamRunner({ attemptId, title, questions, answers: saved, initial }: Props) {
  const [state, setState] = useState(initial);
  const [answers, setAnswers] = useState(saved);
  const [failed, setFailed] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(() => Math.max(0, toPages(sectionOf(questions, initial.phase)).findIndex((page) => page.some((q) => saved[q.id] === undefined))));
  const [left, setLeft] = useState(() => (initial.endsAt ? initial.endsAt - initial.now : 0));
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);
  const [played, setPlayed] = useState<ReadonlySet<string>>(new Set());
  const top = useRef<HTMLParagraphElement>(null);
  const expired = useRef(false);

  // Remaining time comes from the server, so a wrong clock on the phone changes nothing.
  const { endsAt, now, phase } = state;
  useEffect(() => {
    if (!endsAt) return;
    expired.current = false;
    const loadedAt = performance.now();
    const wallAt = Date.now();
    const timer = setInterval(() => {
      // performance.now() may stop while a phone sleeps: take the larger of the two.
      const elapsed = Math.max(performance.now() - loadedAt, Date.now() - wallAt);
      const rest = endsAt - now - elapsed;
      setLeft(Math.max(0, rest));
      if (rest <= 0 && !expired.current) {
        expired.current = true;
        stopSpeaking();
        // After the server's grace period, the page shows the next phase.
        setTimeout(() => reloadPage(), 6000);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [endsAt, now]);

  async function act(action: "endListening" | "startReading" | "finish") {
    stopSpeaking();
    setError(false);
    const reply = await sendExam({ action, attemptId });
    if (typeof reply === "number") return setError(true);
    if (reply.phase === "done") return reloadPage();
    setState(reply);
    setLeft(reply.endsAt ? reply.endsAt - reply.now : 0);
    setIndex(0);
    setConfirming(false);
    window.scrollTo(0, 0);
  }

  async function save(questionId: string, choice: number) {
    setAnswers((a) => ({ ...a, [questionId]: choice }));
    const reply = await sendExam({ action: "answer", attemptId, questionId, choice });
    setFailed((f) => {
      const rest = Object.fromEntries(Object.entries(f).filter(([id]) => id !== questionId));
      return typeof reply === "number" ? { ...rest, [questionId]: choice } : rest;
    });
  }

  if (phase === "break") {
    return (
      <section className="sheet">
        <h1 className="!text-3xl">Le Listening est terminé</h1>
        <p className="my-4">Le Reading dure 75 minutes, pour 100 questions. Le chrono démarre quand tu appuies sur le bouton. Le jour du vrai test, il n&apos;y a pas de pause ici.</p>
        <button className="btn" onClick={() => act("startReading")}>Commencer le Reading</button>
        {error && <p role="alert" className="mt-3">Pas de réponse du serveur. Vérifie ta connexion et réessaie.</p>}
      </section>
    );
  }

  const section = sectionOf(questions, phase);
  const pages = toPages(section);
  const page = pages[index]!;
  const first = section.indexOf(page[0]!);
  const part = page[0]!.part;
  const range = page.length > 1 ? `questions ${first + 1} à ${first + page.length}` : `question ${first + 1}`;
  const total = Math.ceil(left / 1000);
  const missing = section.filter((x) => answers[x.id] === undefined).length;
  const failures = Object.entries(failed);
  const go = (i: number) => {
    stopSpeaking();
    setIndex(i);
    setConfirming(false);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => top.current?.focus({ preventScroll: true }));
  };

  return (
    <section>
      <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-bg px-4 py-3 font-semibold">
        <span>{phase === "listening" ? "Listening" : "Reading"}, partie {part}</span>
        <span role="timer" aria-label="Temps restant" className="text-xl tabular-nums">{Math.floor(total / 60)}:{String(total % 60).padStart(2, "0")}</span>
      </div>
      <div className="sheet">
        <p ref={top} tabIndex={-1} className="mb-3 text-[15px] font-semibold text-soft outline-none">{title}, {partNames[part]} : {range} sur {section.length}</p>
        <div className="grid gap-8">
          {page.map((q, i) => (
            <QuestionView key={q.id} question={q} chosen={answers[q.id] ?? null} hideStimulus={i > 0} onChoose={left > 0 ? (o) => save(q.id, o) : undefined}
              sound={{ played, onStart: (id) => setPlayed((p) => new Set(p).add(id)) }} />
          ))}
        </div>
        {failures.length > 0 && (
          <p role="alert" className="mt-4 font-semibold">
            {failures.length} réponse{failures.length > 1 ? "s" : ""} non enregistrée{failures.length > 1 ? "s" : ""}.{" "}
            <button className="underline" onClick={() => failures.forEach(([id, c]) => save(id, c))}>Réessayer</button>
          </p>
        )}
        <div className="mt-5 flex justify-between gap-3">
          <button className="btn quiet" disabled={index === 0} onClick={() => go(index - 1)}>Précédente</button>
          {index < pages.length - 1 && <button className="btn" onClick={() => go(index + 1)}>Suivante</button>}
        </div>
      </div>
      <details className="mt-4">
        <summary>Toutes les questions ({missing} sans réponse)</summary>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5 pb-4">
          {section.map((x, i) => (
            <button key={x.id} aria-label={`Question ${i + 1}, ${answers[x.id] === undefined ? "sans réponse" : "répondue"}`} aria-current={page.includes(x)}
              className={`min-h-11 rounded-md border border-field text-sm ${answers[x.id] === undefined ? "" : "bg-action text-on-action"} ${page.includes(x) ? "outline-2 outline-offset-1 outline-ink" : ""}`}
              onClick={() => go(pages.findIndex((p) => p.includes(x)))}>{i + 1}</button>
          ))}
        </div>
      </details>
      <div className="mt-6">
        {confirming ? (
          <div className="sheet" role="alert">
            <p className="mb-4">{missing > 0 ? `Il reste ${missing} question${missing > 1 ? "s" : ""} sans réponse. ` : ""}Tu ne pourras plus revenir sur cette partie.</p>
            <div className="flex flex-wrap gap-3">
              <button className="btn" onClick={() => act(phase === "listening" ? "endListening" : "finish")}>{phase === "listening" ? "Terminer le Listening" : "Terminer l'examen"}</button>
              <button className="btn quiet" onClick={() => setConfirming(false)}>Continuer</button>
            </div>
          </div>
        ) : <button className="link" onClick={() => setConfirming(true)}>{phase === "listening" ? "Terminer le Listening" : "Terminer l'examen"}</button>}
        {error && <p role="alert" className="mt-3">Pas de réponse du serveur. Vérifie ta connexion et réessaie.</p>}
      </div>
    </section>
  );
}
