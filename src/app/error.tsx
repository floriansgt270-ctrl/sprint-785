"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="band"><div className="sheet mx-auto grid max-w-md gap-4" role="alert"><h1 className="!text-3xl">Un problème est survenu</h1><p>Tes réponses déjà validées sont enregistrées.</p><button className="btn justify-self-start" onClick={reset}>Réessayer</button></div></main>;
}
