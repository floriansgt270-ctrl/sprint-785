import type { ReactNode } from "react";
import { site } from "@/config/site";
import { pageHref } from "@/lib/api";
import { Footer } from "../Footer";

export function Shell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <>
      <header className="border-b border-line bg-surface px-[max(5vw,16px)] py-2.5">
        <div className="in flex items-center justify-between gap-3">
          <a href={pageHref("programme")} className="py-2 text-[22px] font-bold tracking-[-0.02em]">{site.name}</a>
          <a className="py-2.5 font-medium" href={pageHref("compte")}>Mon compte</a>
        </div>
      </header>
      <main className="px-4 py-8"><div className={`mx-auto ${wide ? "max-w-[960px]" : "max-w-[720px]"}`}>{children}</div></main>
      <Footer />
    </>
  );
}
