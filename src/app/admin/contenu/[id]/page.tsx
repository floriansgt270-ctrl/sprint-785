/* eslint-disable @next/next/no-img-element -- small local drawings */
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { Lesson } from "@/components/Lesson";
import { ADMIN_COOKIE, isValidSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { publishModule, saveQuestion, unpublishModule } from "../../actions";

export const metadata: Metadata = { title: "Relecture", robots: { index: false } };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ etat?: string }> }) {
  if (!isValidSession((await cookies()).get(ADMIN_COOKIE)?.value, process.env.APP_SECRET)) redirect("/admin");
  const mod = await db().module.findUnique({ where: { id: (await params).id }, include: { questions: { orderBy: { position: "asc" }, include: { stimulus: true } } } });
  if (!mod) notFound();
  const { etat } = await searchParams;
  const published = mod.questions.every((q) => q.status === "published");
  return (
    <main className="band"><div className="in max-w-3xl">
      <p><a className="underline" href="/admin/contenu">Retour à la liste</a></p>
      <h1 className="my-4">{mod.title}</h1>
      {etat === "ok" && <p role="status" className="mb-4 rounded-lg bg-tint p-4">Correction enregistrée.</p>}
      {etat === "refus" && <p role="alert" className="mb-4 rounded-lg bg-tint p-4">Correction refusée : il faut des réponses toutes différentes et une explication d&apos;au moins 10 lettres.</p>}
      <Lesson lines={mod.lesson} />
      <ol className="my-8 grid gap-6">{mod.questions.map((q, i) => {
        const shared = q.stimulus && mod.questions[i - 1]?.stimulusId !== q.stimulusId;
        return (
          <li key={q.id} id={q.id} className="sheet">
            {shared && <p lang="en" className="mb-4 whitespace-pre-line rounded-md bg-bg p-3.5">{q.stimulus!.text}</p>}
            {q.image && <img src={`/exams/${q.image}.svg`} alt="" className="mb-4 max-w-sm rounded-md border border-line" />}
            <p><b>{i + 1}. <span lang="en">{q.text || "Photo"}</span></b></p>
            <ul lang="en" className="my-2">{q.options.map((o, k) => <li key={k} className={k === q.answer ? "font-bold text-action" : ""}>{"ABCD"[k]}. {o}</li>)}</ul>
            <p className="text-soft">{q.explanation}</p>
            <details className="!border-0"><summary>Corriger</summary>
              <form action={saveQuestion.bind(null, q.id)} className="grid gap-3">
                {q.stimulus && <label>Texte ou dialogue commun<textarea className="input" name="stimulus" rows={8} defaultValue={q.stimulus.text} /></label>}
                <label>Question<textarea className="input" name="text" rows={2} defaultValue={q.text} /></label>
                {q.options.map((o, k) => <label key={k}>Réponse {"ABCD"[k]}<input className="input" name="option" defaultValue={o} required /></label>)}
                <label>Bonne réponse<select className="input" name="answer" defaultValue={q.answer}>{q.options.map((_, k) => <option key={k} value={k}>{"ABCD"[k]}</option>)}</select></label>
                <label>Explication<textarea className="input" name="explanation" rows={3} defaultValue={q.explanation} required minLength={10} /></label>
                <button className="btn quiet justify-self-start">Enregistrer</button>
              </form>
            </details>
          </li>
        );
      })}</ol>
      {published
        ? <form action={unpublishModule.bind(null, mod.id)}><p className="mb-3">Publié.</p><button className="btn quiet">Retirer du site</button></form>
        : <form action={publishModule.bind(null, mod.id)} className="sheet grid gap-4">
            <label className="flex items-start gap-3"><input type="checkbox" required className="mt-1 size-5 accent-action" />J&apos;ai lu la leçon et toutes les questions : une seule bonne réponse, un anglais correct, une explication juste.</label>
            <button className="btn justify-self-start">Publier</button>
          </form>}
    </div></main>
  );
}
