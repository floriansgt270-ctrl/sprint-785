# Sprint 785

30-day TOEIC preparation. The owner works alone, with a small budget. Reply in simple French; code, names and commits are in English.

## Rules
- Work phase by phase; stop at the end of each phase and wait for the owner's agreement.
- Ask before changing a price, a promise, the design or the stack, before any spending and before any deployment.
- Small commits. Run typecheck, lint, unit and e2e tests before saying something is done. Say plainly what was not tested.
- No secret in the code: `.env`, documented in `.env.example`.
- No fake reviews, user counts, stock or score guarantee. Never strike through a price that was never charged.
- Keep the notice "estimation indicative, partie Reading seulement, ne remplace pas un score officiel".
- No ETS logo. Questions are original; AI-written ones stay drafts until a person reviews them.

## Commands
`npm run dev`, `npm run build`, `npm start`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e` (after a build, with a database), `npm run db:deploy` (migrations), `npm run preview` (static page in `preview/dist`, same components, saves nothing).

## Decisions
- Product name, prices and seasonal copy: `src/config/site.ts`.
- Price: 19 € at launch, then 49 € (changed by the owner on 2026-12-24, was 39 then 69). Chosen on the server from `LAUNCH_END`. 49 € is shown as the future price, not struck through, because it was never charged.
- Measurement: anonymous daily totals for everyone, without identifier or UTM. Per-ad detail and the Meta Pixel only after consent (the CNIL exemption excludes UTM).
- Unsubscribing deletes the lead.
- Unanswered questions are shown as "pas eu le temps" and never make a weak point. The score formula still counts them as wrong.
- Prisma stays on 7.x: the stable client for 8 was not released when the project started. `npm audit` reports issues in the Prisma command-line tool's dependencies; review at each upgrade.
- The rate limiter lives in memory: one server instance only.
- Legal pages are drafts with `[À COMPLÉTER]`, to be reviewed by a professional.
