# Sprint 785

TOEIC preparation in three levels of 30 sessions, sold as a monthly subscription. The owner works alone, with a small budget. Reply in simple French; code, names and commits are in English.

## Rules
- Work phase by phase; stop at the end of each phase and wait for the owner's agreement.
- Ask before changing a price, a promise, the design or the stack, before any spending and before any deployment.
- Small commits. Run typecheck, lint, unit and e2e tests before saying something is done. Say plainly what was not tested.
- No secret in the code: `.env`, documented in `.env.example`.
- No fake reviews, user counts, stock or score guarantee. Never strike through a price that was never charged.
- Keep the notice "estimation indicative, partie Reading seulement, ne remplace pas un score officiel".
- No ETS logo. Questions are original; AI-written ones stay drafts until a person reviews them.

## Commands
`npm run dev`, `npm run build`, `npm start`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e` (after a build, on a test database only: it deletes accounts), `npm run db:deploy` (migrations), `npm run preview` (static page in `preview/dist`, same components, saves nothing), `npm run content` (loads `content/` into the database; keeps what was edited in the admin).

## Decisions
- Product name, prices and seasonal copy: `src/config/site.ts`.
- Price: 19 € per month, subscription without commitment (`site.price`, decided by the owner on 2026-12-25; it replaces the single payment of 2026-12-24). They asked for a crossed-out 39 €: not done, because 39 € was never charged and a false former price is a misleading practice in France.
- Measurement: anonymous daily totals for everyone, without identifier or UTM. Per-ad detail and the Meta Pixel only after consent (the CNIL exemption excludes UTM).
- Unsubscribing deletes the lead.
- Access opens only from the Stripe webhook (`src/lib/purchase.ts`): signed, and each event is recorded with its effects in one transaction.
- Sales stay closed until `SALES_OPEN=true`, Stripe is configured and everything the offer lists is published: 90 sessions, 4 mock exams, the placement test and the 3 end-of-level tests (`src/lib/sales.ts`).
- Login by email link, no password. The link opens a page with a button, because mail scanners open links.
- Answers and explanations of a question leave the server only after the student has answered (or finished the exam).
- The exam clock is the server's. Listening uses the device's English voices; set `audioUrl` to use recordings instead.
- Subscription state is always read again from Stripe when an event arrives (`readSubscription`), never taken from the event: events can come late or in any order. An unpaid month closes the access until it is paid.
- Cancelling (`/resiliation`) keeps the month already paid and can be taken back. Deleting the account stops the subscription first.
- 14-day withdrawal without waiver, refunded automatically (`/retractation`).
- Unanswered questions are shown as "pas eu le temps" and never make a weak point. The score formula still counts them as wrong.
- Prisma stays on 7.x: the stable client for 8 was not released when the project started. `npm audit` reports issues in the Prisma command-line tool's dependencies; review at each upgrade.
- The rate limiter lives in memory: one server instance only.
- Three levels of 30 sessions (basics, intermediate, advanced), decided by the owner on 2026-12-25; built one level at a time, deployed only at the end with their agreement. The first 30 sessions are the intermediate level. A level is offered once its 30 sessions are published (`src/lib/content.ts`).
- The offer texts say "about 20 minutes" a session (lesson and 12 questions).
- The placement test and the end-of-level tests are in `content/tests/`. Their mistakes never come back as reviews. A question of the end-of-level test is named after its session: `check-2-verbs-1`.
- Lessons are plain lines with a sign in front (`src/components/Lesson.tsx`). A changed lesson puts its session back to draft.
- `content/` (paid questions and answers) is ignored by git while the repository is public. Never commit it there.
- Legal pages are drafts, to be reviewed by a professional. The seller's details come from `LEGAL_*` variables (`src/config/legal.ts`), never from the code: the repository is public. Sales stay closed while one is empty, except `LEGAL_MEDIATOR`: the owner chose on 2026-12-25 to open without a mediator, knowing it is required by law. The pages then name none; never invent one.
- The daily job deletes leads after 12 months and accounts 12 months after their last access.
- Hosted on Railway (project `sprint-785`, Europe): a push to `main` deploys. Its options are set in Railway, which no longer reads `railway.json`.
