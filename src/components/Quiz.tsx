"use client";
import { useEffect, useRef, useState, type Ref } from "react";
import { questions, type Question } from "@/content/questions";
import { answer, expire, goBack, goForward, secondsLeft, TIME_LIMIT, type QuizState } from "@/lib/quiz-state";
import { track } from "@/lib/tracking";
import { quizStore } from "./quiz-store";

type BodyProps = { question: Question; chosen: number | null; headingRef?: Ref<HTMLHeadingElement>; onChoose?: (option: number) => void };

function Body({ question, chosen, headingRef, onChoose }: BodyProps) {
  return (
    <>
      {question.passage && (
        <div lang="en" className="mb-4 whitespace-pre-line rounded-md bg-bg p-3.5 text-[15px] leading-normal">{question.passage}</div>
      )}
      <h2 ref={headingRef} tabIndex={-1} lang="en" className="mb-4 !text-xl !font-normal !leading-snug !tracking-normal outline-none">
        {question.text.replace("___", "______")}
      </h2>
      <div lang="en" className="grid gap-2">
        {question.options.map((option, i) => (
          <button key={option} className="option" aria-pressed={chosen === i} onClick={() => onChoose?.(i)}>
            <span aria-hidden="true">{"ABCD"[i]}</span>
            {option}
          </button>
        ))}
      </div>
    </>
  );
}

export function Quiz() {
  const state = quizStore.use();
  const [left, setLeft] = useState(TIME_LIMIT);
  const heading = useRef<HTMLHeadingElement>(null);

  function apply(next: QuizState) {
    const before = quizStore.get();
    if (next === before) return;
    quizStore.set(next);
    if (before.startedAt === null && next.startedAt !== null) track("TestStart");
    if (next.done && !before.done) {
      track("TestComplete");
      // Once React has rendered the result.
      requestAnimationFrame(() => {
        document.getElementById("result")?.scrollIntoView();
        document.getElementById("result-title")?.focus({ preventScroll: true });
      });
    } else if (next.index !== before.index) {
      requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    }
  }

  const running = state.startedAt !== null && !state.done;
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const now = Date.now();
      setLeft(secondsLeft(quizStore.get(), now));
      apply(expire(quizStore.get(), now));
    };
    const first = setTimeout(tick);
    const timer = setInterval(tick, 500);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [running]);

  const question = questions[state.index]!;
  const chosen = state.answers[state.index] ?? null;
  const shown = running ? left : TIME_LIMIT;

  return (
    <div className="sheet" id="test">
      <div className="mb-3 flex justify-between text-[15px] font-semibold text-soft">
        <span>{state.done ? "Test terminé" : `Question ${state.index + 1} sur ${questions.length}`}</span>
        {!state.done && (
          <span className="tabular-nums" role="timer" aria-label="Temps restant">
            {Math.floor(shown / 60)}:{String(shown % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      <div className="dots" aria-hidden="true">
        {questions.map((_, i) => (
          <i key={i} className={!state.done && i === state.index ? "now" : state.answers[i] != null ? "on" : ""} />
        ))}
      </div>
      {state.done ? (
        <p className="text-xl">Ton estimation est prête, <a className="link" href="#result">juste en dessous</a>.</p>
      ) : (
        <>
          <div className="grid">
            <div className="[grid-area:1/1]">
              <Body question={question} chosen={chosen} headingRef={heading} onChoose={(i) => apply(answer(quizStore.get(), i, Date.now()))} />
            </div>
            {/* Every question sits invisibly in the same cell: the longest one sets the height, at any width. */}
            {questions.map((q, i) => i !== state.index && (
              <div key={i} aria-hidden="true" inert className="invisible [grid-area:1/1]"><Body question={q} chosen={null} /></div>
            ))}
          </div>
          <div className="flex min-h-13 justify-between gap-4">
            {state.index > 0 && (
              <button className="link mt-2" onClick={() => apply(goBack(quizStore.get()))}>Question précédente</button>
            )}
            {chosen !== null && state.index < questions.length - 1 && (
              <button className="link ml-auto mt-2" onClick={() => apply(goForward(quizStore.get()))}>Question suivante</button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
