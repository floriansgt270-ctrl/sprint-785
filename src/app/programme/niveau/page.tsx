import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Player } from "@/components/student/Player";
import { Shell } from "@/components/student/Shell";
import { openLevels } from "@/lib/content";
import { db } from "@/lib/db";
import { levels, placementLevel } from "@/lib/levels";
import { requireAccess } from "@/lib/session";
import { findTest, followedLevel, lastTest, runQuestions, testAnswers } from "@/lib/study";
import { chooseLevel, startPlacement } from "./actions";

export const metadata: Metadata = { title: "Ton niveau", robots: { index: false } };

export default async function Page() {
  const { user } = await requireAccess();
  const [test, open] = await Promise.all([findTest("placement"), openLevels()]);
  if (!test) redirect("/programme");
  const run = await lastTest(user.id, test.id);
  if (run && !run.completedAt) return <Shell><Player key={run.id} runId={run.id} title={test.title} lesson={[]} resultHref="programme/niveau" {...await runQuestions(run)} /></Shell>;

  const answers = run && (await testAnswers(run.id));
  const measured = answers && placementLevel(answers);
  const [followed, length] = await Promise.all([followedLevel(user), db().question.count({ where: { moduleId: test.id } })]);
  return (
    <Shell>
      <div className="grid gap-6">
        <section className="sheet grid gap-4">
          {measured ? (
            <>
              <h1 className="!text-3xl">Ton niveau : {levels[measured].name}</h1>
              <p>{answers.filter((a) => a.correct).length} bonnes réponses sur {answers.length}. {levels[measured].detail}</p>
              <ul>{[["Lecture et grammaire", false], ["Écoute", true]].map(([label, listening]) => {
                const part = answers.filter((a) => (a.category === "listening") === listening);
                const right = part.filter((a) => a.correct).length;
                return <li key={String(label)} className="flex justify-between gap-4 border-b border-line py-3"><b>{label}</b><span className="tabular-nums">{right} sur {part.length}</span></li>;
              })}</ul>
              <p className="text-sm text-soft">Estimation indicative. Elle ne remplace pas un score officiel.</p>
              {!open.includes(measured) && <p className="rounded-lg bg-tint p-4">Les séances de ce niveau ne sont pas encore prêtes. Tu suis le niveau {levels[followed].name}, en commençant par tes points faibles.</p>}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <a className="btn" href="/programme">Voir mon programme</a>
                <form action={startPlacement}><button className="link">Refaire le test</button></form>
              </div>
            </>
          ) : (
            <>
              <h1 className="!text-3xl">Par où commencer ?</h1>
              <p>Un test de {length} questions trouve ton niveau, en lecture et en écoute. Prévois 10 minutes et mets tes écouteurs.</p>
              <p>Les questions deviennent de plus en plus difficiles. Si tu ne sais pas, choisis au mieux et continue. Tu peux t&apos;arrêter et reprendre plus tard.</p>
              <form action={startPlacement}><button className="btn">Commencer le test</button></form>
            </>
          )}
        </section>
        <form action={chooseLevel} className="sheet grid gap-4">
          <h2 className="!text-2xl">Choisir moi-même</h2>
          <fieldset className="grid gap-3">
            <legend className="sr-only">Niveau</legend>
            {open.map((l) => (
              <label key={l} className="flex items-start gap-3 rounded-lg border border-line p-4">
                <input className="mt-1 size-5 flex-none accent-action" type="radio" name="level" value={l} defaultChecked={l === followed} required />
                <span><b>{levels[l].name}</b><span className="block text-soft">{levels[l].detail}</span></span>
              </label>
            ))}
          </fieldset>
          <button className="btn quiet justify-self-start">Suivre ce niveau</button>
        </form>
      </div>
    </Shell>
  );
}
