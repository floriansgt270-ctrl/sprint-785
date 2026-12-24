import type { Metadata } from "next";

export const metadata: Metadata = { title: "Désinscription", robots: { index: false }, referrer: "no-referrer" };

// A button, not an automatic action: mail scanners open the links they find.
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  return (
    <main className="band">
      <form className="sheet mx-auto grid max-w-md gap-4" method="post" action={`/api/unsubscribe?token=${encodeURIComponent(String(token ?? ""))}`}>
        <h1 className="!text-3xl">Désinscription</h1>
        <p>Ton email et ton résultat seront supprimés. Tu ne recevras plus rien de notre part.</p>
        <button className="btn">Supprimer mon adresse</button>
      </form>
    </main>
  );
}
