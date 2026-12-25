import { pageHref } from "@/lib/api";
import { programmeCategories, type ProgrammeCategory } from "@/lib/schedule";

export type DashboardData = {
  /** Null while there is only one level. */
  level: string | null;
  /** Every session is done: the end-of-level test is open. */
  checkReady: boolean;
  units: { id: string; title: string; category: string | null; done: boolean; started: boolean }[];
  exams: { id: string; title: string; status: "new" | "running" | "done"; range: string | null }[];
  stats: { category: string; right: number; total: number }[];
  dueReviews: number;
  doneToday: number;
  streak: number;
  pace: { days: number; perDay: number; reachable: number };
  examDate: string | null;
  daysToExam: number | null;
  access: string;
};

export function Dashboard({ level, checkReady, units, exams, stats, dueReviews, doneToday, streak, pace, examDate, daysToExam, access }: DashboardData) {
  const done = units.filter((u) => u.done).length;
  const next = units.find((u) => !u.done);
  const finished = doneToday >= pace.perDay;
  const nextExam = exams.find((e) => e.status !== "done");
  // One mock exam per quarter of the programme.
  const examDue = nextExam && done >= Math.round((units.length / 4) * (exams.indexOf(nextExam) + 1));
  return (
    <div className="grid gap-10">
      <section className="sheet">
        {level && <p className="mb-2 font-semibold text-soft">Niveau : {level}. <a className="underline" href={pageHref("programme/niveau")}>Changer</a></p>}
        <h1 className="!text-3xl">{!next ? "Tu as fini tes séances" : finished ? "C'est fait pour aujourd'hui" : "Ta séance du jour"}</h1>
        {next ? (
          <>
            <p className="mt-3 text-xl font-semibold">{next.title}</p>
            <p className="text-soft">
              {programmeCategories[next.category as ProgrammeCategory]}, environ 15 minutes{dueReviews > 0 ? `, avec ${Math.min(dueReviews, 8)} question${dueReviews > 1 ? "s" : ""} à revoir` : ""}.
              {pace.perDay > 1 && ` Objectif : ${pace.perDay} séances par jour.`}
            </p>
            <a className={`btn mt-4 ${finished ? "quiet" : ""}`} href={pageHref(`programme/seance/${next.id}`)}>{next.started ? "Reprendre la séance" : finished ? "Prendre de l'avance" : "Commencer"}</a>
          </>
        ) : dueReviews > 0
          ? <><p className="my-3">{dueReviews} question{dueReviews > 1 ? "s" : ""} à revoir aujourd&apos;hui.</p><a className="btn" href={pageHref("programme/revision")}>Revoir mes erreurs</a></>
          : <p className="mt-3">Rien à revoir aujourd&apos;hui. Tes erreurs reviendront ici le jour prévu.</p>}
        {next && finished && dueReviews > 0 && <a className="btn ml-3 mt-4" href={pageHref("programme/revision")}>Revoir mes erreurs</a>}
        {checkReady && <p className="mt-5 rounded-lg bg-tint p-4">Tu as fait toutes les séances de ce niveau. <a className="underline" href={pageHref("programme/bilan")}>Passer le test de fin de niveau</a></p>}
        {examDue && <p className="mt-5 rounded-lg bg-tint p-4">C&apos;est le bon moment pour ton examen blanc de la semaine. Prévois 2 heures. <a className="underline" href={pageHref(`programme/examen/${nextExam.id}`)}>{nextExam.title}</a></p>}
      </section>
      <section aria-label="Ton avancement">
        <dl className="grid grid-cols-2 gap-4 min-[761px]:grid-cols-4">
          {[
            [`${done} / ${units.length}`, "séances faites"],
            [String(streak), streak > 1 ? "jours de suite" : "jour de suite"],
            [String(dueReviews), "à revoir"],
            [daysToExam === null ? "–" : daysToExam < 0 ? "Passé" : `J-${daysToExam}`, "avant ton test"],
          ].map(([value, label]) => <div key={label} className="sheet flex flex-col-reverse justify-end"><dt className="text-soft">{label}</dt><dd className="text-3xl font-bold">{value}</dd></div>)}
        </dl>
        <p className="mt-4 text-soft">
          {examDate ? `Test le ${examDate}. ` : "Pas de date de test. "}
          {examDate && daysToExam !== null && daysToExam >= 0 && pace.reachable < units.length - done && `Avec 2 séances par jour, tu en feras ${pace.reachable} : on commence par les plus utiles pour toi. `}
          <a className="underline" href={pageHref("compte")}>Changer la date</a>. {access}
        </p>
      </section>
      {stats.length > 0 && (
        <section>
          <h2 className="mb-4">Tes résultats par thème</h2>
          <ul>{stats.map((s) => (
            <li key={s.category} className="grid grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-3 border-b border-line py-3">
              <b>{programmeCategories[s.category as ProgrammeCategory]}</b>
              <progress className="bar" value={s.right} max={s.total} aria-label={programmeCategories[s.category as ProgrammeCategory]} />
              <span className="text-right tabular-nums">{Math.round((s.right / s.total) * 100)} %</span>
            </li>
          ))}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-4">Tes examens blancs</h2>
        <ul className="grid gap-4 min-[761px]:grid-cols-2">{exams.map((e) => (
          <li key={e.id} className="sheet flex flex-wrap items-center justify-between gap-3">
            <div><h3>{e.title}</h3><p className="text-soft">{e.status === "done" ? `Estimation : ${e.range} sur 990` : e.status === "running" ? "En cours, le chrono tourne" : "2 heures, 200 questions"}</p></div>
            <a className="btn quiet" href={pageHref(`programme/examen/${e.id}`)} aria-label={`${e.status === "done" ? "Correction" : e.status === "running" ? "Reprendre" : "Ouvrir"} : ${e.title}`}>{e.status === "done" ? "Correction" : e.status === "running" ? "Reprendre" : "Ouvrir"}</a>
          </li>
        ))}</ul>
      </section>
      <section>
        <h2 className="mb-2">Tes {units.length} séances</h2>
        <p className="mb-4 text-soft">Rangées selon tes points faibles. Tu peux refaire une séance terminée.</p>
        <ol>{units.map((u, i) => (
          <li key={u.id}><a href={pageHref(`programme/seance/${u.id}`)} className="flex min-h-12 items-center gap-3 border-b border-line py-3 hover:bg-tint">
            <span className="w-7 flex-none text-right tabular-nums text-soft">{i + 1}</span>
            <span className="flex-1"><b>{u.title}</b> <span className="block text-sm text-soft">{programmeCategories[u.category as ProgrammeCategory]}</span></span>
            <span className={`flex-none text-sm font-semibold ${u.done ? "text-action" : "text-soft"}`}>{u.done ? "Faite" : u.started ? "Commencée" : ""}</span>
          </a></li>
        ))}</ol>
      </section>
    </div>
  );
}
