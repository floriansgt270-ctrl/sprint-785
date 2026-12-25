import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, isValidSession } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { isLevel, levels } from "@/lib/levels";

export const metadata: Metadata = { title: "Contenu", robots: { index: false } };

export default async function Page() {
  if (!isValidSession((await cookies()).get(ADMIN_COOKIE)?.value, process.env.APP_SECRET)) redirect("/admin");
  const modules = await db().module.findMany({ orderBy: [{ kind: "desc" }, { level: "asc" }, { position: "asc" }], include: { questions: { select: { status: true } } } });
  return (
    <main className="band"><div className="in max-w-3xl">
      <p><a className="underline" href="/admin">Retour aux résultats</a></p>
      <h1 className="my-4">Contenu à relire</h1>
      <p className="mb-6 text-soft">Les élèves ne voient une séance que lorsqu&apos;elle est publiée. Les ventes restent fermées tant que tout le programme ne l&apos;est pas : les 90 séances, les 4 examens, le test de départ et les 3 tests de fin de niveau.</p>
      <ul>{modules.map((m) => {
        const drafts = m.questions.filter((q) => q.status !== "published").length;
        return <li key={m.id}><a className="flex justify-between gap-4 border-b border-line py-3" href={`/admin/contenu/${m.id}`}><span><b>{m.title}</b>{m.kind === "unit" && isLevel(m.level) && <span className="block text-sm text-soft">Niveau : {levels[m.level].name}</span>}</span><span className="flex-none text-soft">{drafts ? `${drafts} à relire` : "Publié"}</span></a></li>;
      })}</ul>
    </div></main>
  );
}
