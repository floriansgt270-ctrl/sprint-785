import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Player } from "@/components/student/Player";
import { Shell } from "@/components/student/Shell";
import { openLevels } from "@/lib/content";
import { checkedUnit, levels, PASS, passed } from "@/lib/levels";
import { requireAccess } from "@/lib/session";
import { findTest, followedLevel, lastTest, levelDone, runQuestions, studentUnits, testAnswers } from "@/lib/study";
import { nextLevel, startCheck } from "./actions";

export const metadata: Metadata = { title: "Fin de niveau", robots: { index: false } };

export default async function Page() {
  const { user } = await requireAccess();
  const level = await followedLevel(user);
  const test = await findTest("check", level);
  if (!test || !(await levelDone(user, level))) redirect("/programme");
  const run = await lastTest(user.id, test.id);
  if (run && !run.completedAt) return <Shell><Player key={run.id} runId={run.id} title={test.title} lesson={[]} resultHref="programme/bilan" {...await runQuestions(run)} /></Shell>;

  const { name } = levels[level];
  if (!run) return (
    <Shell><div className="sheet grid gap-4">
      <h1 className="!text-3xl">Test de fin de niveau</h1>
      <p>Une question par séance du niveau {name}. Il faut {PASS * 100} % de bonnes réponses. Prévois 15 minutes et mets tes écouteurs.</p>
      <form action={startCheck}><button className="btn">Commencer le test</button></form>
    </div></Shell>
  );

  const [answers, units, open] = await Promise.all([testAnswers(run.id), studentUnits(user, level), openLevels()]);
  const right = answers.filter((a) => a.correct).length;
  const ok = passed(right, answers.length);
  const missed = new Set(answers.filter((a) => !a.correct).map((a) => checkedUnit(a.questionId)));
  const next = open.find((l) => l === level + 1);
  return (
    <Shell><div className="sheet grid gap-4">
      <h1 className="!text-3xl">{ok ? `Niveau ${name} réussi` : "Encore un petit effort"}</h1>
      <p className="text-5xl font-bold tracking-tight">{right} sur {answers.length}</p>
      <p>{!ok ? `Il faut ${Math.ceil(answers.length * PASS)} bonnes réponses. Refais les séances ci-dessous, puis repasse le test.`
        : next ? `Tu peux passer au niveau ${levels[next].name}.` : "Tu as fini ce niveau. Continue avec les examens blancs et tes erreurs à revoir."}</p>
      {missed.size > 0 && (
        <section>
          <h2 className="mb-2 !text-xl">{ok ? "À revoir quand même" : "Les séances à refaire"}</h2>
          <ul>{units.filter((u) => missed.has(u.id)).map((u) => <li key={u.id} className="border-b border-line"><a className="flex min-h-12 items-center underline" href={`/programme/seance/${u.id}`}>{u.title}</a></li>)}</ul>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {ok && next ? <form action={nextLevel}><button className="btn">Passer au niveau {levels[next].name}</button></form> : <a className="btn" href="/programme">Retour au programme</a>}
        <form action={startCheck}><button className="link">Refaire le test</button></form>
      </div>
    </div></Shell>
  );
}
