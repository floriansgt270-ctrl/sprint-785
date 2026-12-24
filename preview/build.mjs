// Builds preview/dist/index.html: the real components in one static page.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

mkdirSync("preview/dist", { recursive: true });
const swapApi = {
  name: "swap-api",
  setup: (b) => b.onResolve({ filter: /(^@\/lib|^\.)\/api$/ }, () => ({ path: path.resolve("preview/api.ts") })),
};
const { outputFiles } = await build({
  entryPoints: ["preview/main.tsx"], bundle: true, write: false, minify: true, jsx: "automatic", target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' }, plugins: [swapApi],
});
execFileSync("npx", ["@tailwindcss/cli", "-i", "src/app/globals.css", "-o", "preview/dist/site.css", "--minify"], { stdio: "ignore" });
const font = readFileSync("node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2", "base64");
const css = `@font-face{font-family:"Figtree Variable";font-weight:300 900;font-display:swap;src:url(data:font/woff2;base64,${font}) format("woff2")}${readFileSync("preview/dist/site.css", "utf8")}`;
const js = outputFiles[0].text.replaceAll("</script", "<\\/script");
writeFileSync("preview/dist/index.html", `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Sprint 785</title>
<meta name="claude:search" content="Aperçu d'un site de préparation au TOEIC en 30 jours : page de vente et mini-test gratuit de 15 questions en 5 minutes, avec estimation Reading, points faibles, plan de 4 semaines, correction et offre de lancement. Style sobre, blanc, gris clair et bleu. Landing page, quiz.">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head>
<body><div id="root"></div><script type="module">${js}</script></body></html>`);
