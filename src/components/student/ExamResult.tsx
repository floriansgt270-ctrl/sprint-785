"use client";
import { useState } from "react";
import { pageHref } from "@/lib/api";
import { estimateSection } from "@/lib/exam";
import type { Correction } from "@/lib/player-types";
import { QuestionView } from "./QuestionView";

type Props = { title: string; listeningRight: number; readingRight: number; corrections: Correction[] };

export function ExamResult({ title, listeningRight, readingRight, corrections }: Props) {
  const [onlyErrors, setOnlyErrors] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const count = (listening: boolean) => corrections.filter((c) => c.part <= 4 === listening).length;
  const l = estimateSection(listeningRight, count(true));
  const r = estimateSection(readingRight, count(false));
  const parts = [...new Set(corrections.map((c) => c.part))].map((part) => {
    const list = corrections.filter((c) => c.part === part);
    return { part, total: list.length, right: list.filter((c) => c.choice === c.answer).length };
  });
  const shown = corrections.map((c, i) => ({ ...c, number: i + 1 })).filter((c) => !onlyErrors || c.choice !== c.answer);
  return (
    <div className="grid gap-8">
      <section className="sheet">
        <h1 className="!text-3xl">{title} : ton résultat</h1>
        <p className="mt-4 text-[clamp(40px,8vw,64px)] font-bold leading-none tracking-tight">{l.low + r.low} à {l.high + r.high} <span className="text-2xl font-semibold tracking-normal text-soft">sur 990</span></p>
        <dl className="my-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="font-semibold">Listening</dt><dd>{listeningRight} sur {count(true)}, soit environ {l.low} à {l.high} (B2 à partir de 400)</dd></div>
          <div><dt className="font-semibold">Reading</dt><dd>{readingRight} sur {count(false)}, soit environ {r.low} à {r.high} (B2 à partir de 385)</dd></div>
        </dl>
        <small>Estimation indicative : ETS ne publie pas sa conversion en points. Elle ne remplace pas un score officiel.</small>
      </section>
      <section>
        <h2 className="mb-4">Par partie</h2>
        <ul>{parts.map((p) => (
          <li key={p.part} className="grid grid-cols-[5rem_1fr_4rem] items-center gap-3 border-b border-line py-3">
            <b>Partie {p.part}</b><progress className="bar" value={p.right} max={p.total} aria-label={`Partie ${p.part}`} /><span className="text-right">{p.right} / {p.total}</span>
          </li>
        ))}</ul>
      </section>
      <section>
        <h2 className="mb-3">Correction</h2>
        <label className="mb-3 flex items-center gap-3"><input type="checkbox" className="size-5 accent-action" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} />Montrer seulement mes erreurs</label>
        {shown.map((c) => (
          <details key={c.id} open={open === c.id} onToggle={(e) => { const isOpen = e.currentTarget.open; setOpen((o) => (isOpen ? c.id : o === c.id ? null : o)); }}>
            <summary>{c.number}. {c.choice === null ? "Sans réponse" : c.choice === c.answer ? "Juste" : "À revoir"} : <span lang="en">{(c.text || "Photo").replace("___", "…")}</span></summary>
            {open === c.id && <div className="pb-4"><QuestionView question={c} chosen={c.choice} answer={c.answer} /><p className="mt-4 rounded-lg bg-tint p-4">{c.explanation}</p></div>}
          </details>
        ))}
        {shown.length === 0 && <p>Aucune erreur.</p>}
      </section>
      <a className="btn justify-self-start" href={pageHref("programme")}>Retour au programme</a>
    </div>
  );
}
