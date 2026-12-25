"use client";
import { useEffect, useRef, useState } from "react";
import { pageHref, sendAnswer } from "@/lib/api";
import type { AnswerResult, PlayerQuestion } from "@/lib/player-types";
import { stopSpeaking } from "@/lib/speech";
import { fr, Lesson } from "../Lesson";
import { QuestionView } from "./QuestionView";

type Props = { runId: string; title: string; lesson: string[]; questions: PlayerQuestion[]; answered: Record<string, boolean>;
  /** A test: no correction after each answer, and the result is on this page. */
  resultHref?: string };

export function Player({ runId, title, lesson, questions, answered, resultHref }: Props) {
  const [results, setResults] = useState(answered);
  const [index, setIndex] = useState(() => questions.findIndex((q) => answered[q.id] === undefined));
  const [showLesson, setShowLesson] = useState(lesson.length > 0 && Object.keys(answered).length === 0);
  const [started, setStarted] = useState(!showLesson);
  const [chosen, setChosen] = useState<number | null>(null);
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => { shownAt.current = Date.now(); }, [index, showLesson]);

  const question = questions[index];
  const count = Object.keys(results).length;

  async function choose(option: number) {
    if (chosen !== null || !question) return;
    stopSpeaking();
    setChosen(option);
    setError(null);
    const reply = await sendAnswer({ runId, questionId: question.id, choice: option, durationMs: Math.min(3600_000, Math.max(0, Date.now() - shownAt.current)) });
    if (typeof reply === "number") {
      setChosen(null);
      setError(reply === 401 ? "Ta connexion a expiré. Reconnecte-toi : ta séance reprendra ici." : "Ta réponse n'a pas été enregistrée. Vérifie ta connexion et réessaie.");
      return;
    }
    const known = { ...results, [question.id]: reply.correct };
    setResults(known);
    if (resultHref) return next(known);
    setChosen(reply.choice);
    setResult(reply);
    requestAnimationFrame(() => {
      feedback.current?.focus({ preventScroll: true });
      // On a phone, the explanation of a long question would stay below the screen.
      feedback.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function next(known = results) {
    stopSpeaking();
    setResult(null);
    setChosen(null);
    setIndex(questions.findIndex((q) => known[q.id] === undefined));
    window.scrollTo(0, 0);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function toggleLesson(show: boolean) {
    stopSpeaking();
    setStarted(true);
    setShowLesson(show);
    window.scrollTo(0, 0);
  }

  if (showLesson) {
    return (
      <article className="sheet">
        <h1 className="!text-3xl">{fr(title)}</h1>
        <div className="my-5"><Lesson lines={lesson} /></div>
        <button className="btn" onClick={() => toggleLesson(false)}>{started ? "Reprendre les questions" : "Commencer les questions"}</button>
      </article>
    );
  }

  if (!question && resultHref) {
    return (
      <article className="sheet">
        <h1 ref={heading} tabIndex={-1} className="!text-3xl outline-none">Test terminé</h1>
        <a className="btn mt-5" href={pageHref(resultHref)}>Voir mon résultat</a>
      </article>
    );
  }

  if (!question) {
    const right = Object.values(results).filter(Boolean).length;
    const wrong = questions.filter((q) => results[q.id] === false);
    return (
      <article className="sheet">
        <h1 ref={heading} tabIndex={-1} className="!text-3xl outline-none">Séance terminée</h1>
        <p className="my-3 text-5xl font-bold tracking-tight">{right} sur {questions.length}</p>
        <p>{wrong.length ? `Tes erreurs (${wrong.length}) reviennent demain, puis de plus en plus tard tant que tu les réussis.` : "Aucune erreur. Tu peux passer à la suite."}</p>
        {wrong.length > 0 && (
          <ul className="tick-none mt-4 grid gap-2">{wrong.map((q) => <li key={q.id} lang="en" className="border-b border-line pb-2">{(q.text || "Photo").replace("___", "…")}</li>)}</ul>
        )}
        <a className="btn mt-6" href={pageHref("programme")}>Retour au programme</a>
      </article>
    );
  }

  return (
    <article className="sheet">
      <div className="mb-3 flex items-baseline justify-between gap-3 text-[15px] font-semibold text-soft">
        <h1 className="!text-[15px] !font-semibold !tracking-normal">{fr(title)}</h1>
        <span className="flex-none">{Math.min(questions.length, count + (result ? 0 : 1))} sur {questions.length}</span>
      </div>
      <progress className="bar mb-5" value={count} max={questions.length} aria-label="Avancement de la séance" />
      {question.review && <p className="mb-3 inline-block rounded-md bg-tint px-2.5 py-1 text-sm font-semibold text-action">Déjà ratée : on la revoit</p>}
      <QuestionView question={question} chosen={chosen} answer={result?.answer} headingRef={heading} onChoose={chosen === null ? choose : undefined} />
      {error && <p role="alert" className="mt-4 font-semibold">{error} {error.startsWith("Ta connexion") && <a className="underline" href={pageHref("connexion")}>Me connecter</a>}</p>}
      {result && (
        <div ref={feedback} tabIndex={-1} className="mt-5 scroll-mb-24 rounded-lg bg-tint p-4 outline-none" role="status">
          <b>{result.correct ? "Juste." : "À revoir."}</b> {result.explanation}
        </div>
      )}
      {result && <button className="btn mt-4 w-full sm:w-auto" onClick={() => next()}>{count >= questions.length ? "Voir mon résultat" : "Question suivante"}</button>}
      {lesson.length > 0 && <p className="mt-4"><button className="link" onClick={() => toggleLesson(true)}>Revoir la leçon</button></p>}
    </article>
  );
}
