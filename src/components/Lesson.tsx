/**
 * A lesson is a list of lines, stored as plain text. The first sign says what a line is:
 * "# title", "> English | French" (example), "= English | French" (list), "! wrong | right" (trap).
 * Any other line is a paragraph.
 */
const kinds = { "#": "title", ">": "example", "=": "list", "!": "trap" } as const;
type Block = { kind: (typeof kinds)[keyof typeof kinds] | "text"; rows: string[][] };

export function lessonBlocks(lines: string[]): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    const kind = line[1] === " " ? kinds[line[0] as keyof typeof kinds] ?? "text" : "text";
    const row = kind === "text" ? [line] : line.slice(2).split("|").map((s) => s.trim());
    const last = blocks.at(-1);
    if (last?.kind === kind && kind !== "text" && kind !== "title") last.rows.push(row);
    else blocks.push({ kind, rows: [row] });
  }
  return blocks;
}

/** Keeps French signs with their word at the end of a line. */
export const fr = (text = "") => text.replace(/« /g, "«\u00a0").replace(/ ([»:;?!])/g, "\u00a0$1");

export function Lesson({ lines }: { lines: string[] }) {
  return (
    <div className="grid gap-3 text-[17px]">
      {lessonBlocks(lines).map(({ kind, rows }, i) => {
        if (kind === "title") return <h2 key={i} className="mt-4 !text-xl">{fr(rows[0]?.[0])}</h2>;
        if (kind === "text") return <p key={i}>{fr(rows[0]?.[0])}</p>;
        if (kind === "example") return (
          <ul key={i} className="grid gap-3 rounded-lg bg-tint p-4">{rows.map(([en, french], k) => <li key={k}><b lang="en">{en}</b><span className="block text-base text-soft">{fr(french)}</span></li>)}</ul>
        );
        if (kind === "list") return (
          <dl key={i}>{rows.map(([en, french], k) => <div key={k} className="grid gap-x-4 border-b border-line py-2 sm:grid-cols-2"><dt lang="en" className="font-bold">{en}</dt><dd>{fr(french)}</dd></div>)}</dl>
        );
        return (
          <ul key={i} className="grid gap-3">{rows.map(([wrong, right], k) => (
            <li key={k} className="rounded-lg border border-line p-4"><span className="block text-soft">Faux : <span lang="en">{wrong}</span></span><b>Juste : <span lang="en">{right}</span></b></li>
          ))}</ul>
        );
      })}
    </div>
  );
}
