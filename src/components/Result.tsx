"use client";
import { categories, questions } from "@/content/questions";
import { buildPlan, categoryResults } from "@/lib/plan";
import { initialQuiz } from "@/lib/quiz-state";
import { B1, B2, estimateReading, levelMessage, MAX_SCORE } from "@/lib/score";
import { quizStore } from "./quiz-store";

const percent = (score: number) => `${(score / MAX_SCORE) * 100}%`;
const sentence = (text: string) => (text.endsWith(".") ? "" : ".");
/** French punctuation must not start a line. */
const typeset = (text: string) => text.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

export function Result() {
  const { done, answers } = quizStore.use();
  if (!done) return null;

  const range = estimateReading(answers);
  const results = categoryResults(answers);
  const right = results.reduce((sum, r) => sum + r.right, 0);
  const missed = results.reduce((sum, r) => sum + r.missed, 0);

  function restart() {
    quizStore.set(initialQuiz);
    document.getElementById("test")?.scrollIntoView({ block: "center" });
  }

  return (
    <section className="band bg-surface" id="result" aria-labelledby="result-title">
      <div className="in">
        <div className="two">
          <div>
            <h2 id="result-title" tabIndex={-1} className="outline-none">Ton estimation en Reading</h2>
            <p className="mb-1.5 mt-3.5 flex flex-wrap items-baseline gap-x-3 leading-none">
              <span data-testid="range" className="text-[clamp(44px,6vw,64px)] font-bold tracking-[-0.04em]">{range.low} à {range.high}</span>
              <span className="text-2xl font-semibold text-soft">sur {MAX_SCORE}</span>
            </p>
            <p>
              {right} {right > 1 ? "bonnes réponses" : "bonne réponse"} sur {questions.length}
              {missed > 0 && `, ${plural(missed, "question")} sans réponse`}. {levelMessage(range)}
            </p>
            <div className="scale" aria-hidden="true">
              <i style={{ left: percent(range.low), width: percent(range.high - range.low) }} />
              <span style={{ left: percent(B1) }}><b>B1 : {B1}</b></span>
              <span style={{ left: percent(B2) }}><b>B2 : {B2}</b></span>
            </div>
            <small className="block">
              Estimation indicative sur {questions.length} questions, pour la partie Reading seulement (sur {MAX_SCORE}). Le
              score total du test est sur 990. Elle ne remplace pas un score officiel.
            </small>
          </div>
          <div>
            <h2>Tes points faibles et forts</h2>
            <ul className="mt-4">
              {results.map((r) => (
                <li key={r.category} className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line py-3">
                  <b>{categories[r.category].name}</b>
                  <span className="flex items-center gap-3">
                    <small>{r.right} sur 3{r.missed > 0 && `, ${r.missed} pas eu le temps`}</small>
                    <span className="marks flex gap-1.5" aria-hidden="true">
                      {[...Array(r.right).fill("right"), ...Array(r.wrong).fill(""), ...Array(r.missed).fill("missed")].map((c, i) => <i key={i} className={c} />)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <h2 className="mt-14">Ton plan sur 30 jours</h2>
        <p className="mt-3 text-soft">Environ 20 minutes par jour, plus un examen blanc chaque semaine.</p>
        <ol className="my-7 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 min-[761px]:grid-cols-4">
          {buildPlan(results).map((week, i) => (
            <li key={i} className="rounded-xl border border-line p-4.5">
              <b className="text-[15px] !font-semibold text-action">Semaine {i + 1}</b>
              <h3>{week.title}</h3>
              <p className="text-[15px] text-soft">{week.text}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          <a className="btn" href="#offre">Voir le programme complet</a>
          <button className="btn quiet" onClick={restart}>Refaire le test</button>
        </div>
        <h2 className="mb-3 mt-14">Ta correction</h2>
        {questions.map((q, i) => {
          const given = answers[i] ?? null;
          const ok = given === q.answer;
          return (
            <details key={i} open={!ok}>
              <summary>
                {i + 1}. {ok ? "Juste" : given === null ? "Sans réponse" : "À revoir"} : <span lang="en">{q.text.replace("___", "…")}</span>
              </summary>
              <p>
                {given !== null && !ok && <>Ta réponse : <span lang="en">{q.options[given]}</span>{sentence(q.options[given]!)} </>}
                Bonne réponse : <b lang="en">{q.options[q.answer]}</b>{sentence(q.options[q.answer])} {typeset(q.explanation)}
              </p>
            </details>
          );
        })}
      </div>
    </section>
  );
}
