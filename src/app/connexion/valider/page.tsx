import type { Metadata } from "next";
import { logIn } from "../actions";

export const metadata: Metadata = { title: "Connexion", robots: { index: false }, referrer: "no-referrer" };

// A button, because mail scanners open links and would use up the token.
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="band">
      <form action={logIn.bind(null, String(token ?? ""))} className="sheet mx-auto grid max-w-md gap-4">
        <h1 className="!text-3xl">Te revoilà</h1>
        <button className="btn">Ouvrir mon programme</button>
      </form>
    </main>
  );
}
