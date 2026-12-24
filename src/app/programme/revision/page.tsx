import type { Metadata } from "next";
import { Player } from "@/components/student/Player";
import { Shell } from "@/components/student/Shell";
import { requireAccess } from "@/lib/session";
import { openRun, runQuestions } from "@/lib/study";

export const metadata: Metadata = { title: "Révision", robots: { index: false } };

export default async function Page() {
  const { user } = await requireAccess();
  const run = await openRun(user, null);
  return (
    <Shell>
      {run ? <Player key={run.id} runId={run.id} title="Tes erreurs à revoir" lesson={[]} {...await runQuestions(run)} />
        : <div className="sheet"><h1 className="!text-3xl">Rien à revoir aujourd&apos;hui</h1><a className="btn mt-5" href="/programme">Retour au programme</a></div>}
    </Shell>
  );
}
