import { readdirSync, readFileSync, rmSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import Stripe from "stripe";
import { CRON_SECRET, EMAILS, WEBHOOK_SECRET } from "../../playwright.config";
import { questions as quiz } from "../../src/content/questions";
import { expectAccessible, expectFits, sql } from "./helpers";

// One shop, one story: the tests share the database and run in order.
test.describe.configure({ mode: "serial" });

const run = Date.now();
// Long on purpose: it must not widen a phone page.
const student = `student-with-a-very-long-address-${run}@some-university.example.com`;
let page: Page;
const errors: string[] = [];

const emails = (to: string) => {
  try {
    return readFileSync(EMAILS, "utf8").trim().split("\n").map((l) => JSON.parse(l) as { to: string; subject: string; text: string }).filter((m) => m.to === to);
  } catch { return []; }
};
const linkIn = (text: string) => /http\S+token=\S+/.exec(text)![0];

async function webhook(event: object, secret = WEBHOOK_SECRET) {
  const payload = JSON.stringify(event);
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
  return (await fetch("http://localhost:3001/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": header } })).status;
}
const paidEvent = (id: string, email: string, more: object = {}) => ({
  id: `evt_${id}`, object: "event", type: "checkout.session.completed",
  data: { object: {
    id: `cs_${id}`, object: "checkout.session", payment_status: "paid", amount_total: 1900, currency: "eur", subscription: `sub_${id}`,
    customer_details: { email }, metadata: { product: "programme", profile: '{"reading":1,"verbs":0,"forms":0,"linkers":0,"vocabulary":0}' }, ...more,
  } },
});

type Call = { method: string; url: string; params: Record<string, string> };
const stripeCalls = async () => (await (await fetch("http://localhost:4242/calls")).json()) as Call[];
/** Changes a subscription at the stand-in, then announces it as Stripe would. */
async function subscriptionBecomes(id: string, changes: object, type = "customer.subscription.updated", object: object = { id }) {
  await fetch(`http://localhost:4242/test/subscriptions/${id}`, { method: "POST", body: JSON.stringify(changes) });
  expect(await webhook({ id: `evt_${type}_${Math.random()}`, object: "event", type, data: { object } })).toBe(200);
}
const period = (start: number, end: number) => ({ data: [{ id: "si_test", current_period_start: Math.floor(Date.now() / 1000) + start * 86400, current_period_end: Math.floor(Date.now() / 1000) + end * 86400 }] });

async function logInAs(target: Page, email: string) {
  await target.goto("/connexion");
  const before = emails(email).length;
  await target.getByLabel("Ton email").fill(email);
  await target.getByRole("button", { name: "Recevoir mon lien" }).click();
  await expect(target.getByRole("status")).toContainText("Si un compte existe");
  await expect.poll(() => emails(email).length).toBe(before + 1);
  await target.goto(linkIn(emails(email).at(-1)!.text));
  await target.getByRole("button", { name: "Ouvrir mon programme" }).click();
  await target.waitForURL(/programme$/);
}

/** English voices for a browser that has none. Reading takes 20 ms unless told to wait. */
const fakeVoices = () => {
  const w = window as unknown as { said: string[]; slow: boolean };
  w.said = [];
  class Utterance { onend?: () => void; onerror?: () => void; voice = null; constructor(public text: string) {} }
  let speaking: Utterance | null = null;
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance });
  Object.defineProperty(window, "speechSynthesis", { value: {
    getVoices: () => [{ name: "Samantha", lang: "en-US" }, { name: "Daniel", lang: "en-GB" }],
    speak: (u: Utterance) => { w.said.push(u.text); speaking = u; if (!w.slow) setTimeout(() => u.onend?.(), 20); },
    cancel: () => { const u = speaking; speaking = null; u?.onerror?.(); },
    addEventListener() {},
  } });
};

const answerOf = async (id: string) => (await sql(`select answer from "Question" where id = $1`, [id]))[0].answer as number;

/** Answers a whole test, right or wrong as told, with a reload on the way. */
async function answerTest(moduleId: string, right: (q: { id: string; difficulty: number }) => boolean) {
  const list = await sql(`select id, difficulty, answer, cardinality(options) n from "Question" where "moduleId" = $1 order by position`, [moduleId]);
  for (const [i, q] of list.entries()) {
    await expect(page.getByText(`${i + 1} sur ${list.length}`)).toBeVisible();
    if (i === 2) await page.reload();
    await page.locator(".option").nth(right(q as never) ? q.answer : (q.answer + 1) % q.n).click();
  }
  await expect(page.getByRole("heading", { name: "Test terminé" })).toBeVisible();
  await page.getByRole("link", { name: "Voir mon résultat" }).click();
}

test.beforeAll(async ({ browser }) => {
  rmSync(EMAILS, { force: true });
  await sql(`update "Question" set status = 'draft', "editedAt" = null`);
  await sql(`delete from "User"`);
  await sql(`delete from "Purchase"`);
  page = await (await browser.newContext()).newPage();
  await page.addInitScript(fakeVoices);
  await page.addInitScript(() => localStorage.setItem("consent", JSON.stringify({ status: "denied", at: Date.now() })));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/status of (400|401|403|404|409)|ERR_FAILED/.test(m.text()) && errors.push(m.text()));
});
test.afterAll(async () => {
  await sql(`update "Question" set status = 'draft', "editedAt" = null`);
  await page.close();
});

test("nothing can be bought before every question is reviewed; the admin reviews and publishes", async () => {
  await page.goto("/acheter");
  await expect(page.getByText("n'est pas encore ouvert")).toBeVisible();
  expect(await page.evaluate(async () => (await fetch("/api/checkout", { method: "POST", body: '{"terms":true}' })).status)).toBe(409);

  await page.goto("/admin/contenu/verbs-1");
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByLabel("Mot de passe").fill("wrong");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
  await page.getByLabel("Mot de passe").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Questions à relire : 1994")).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);

  await page.getByRole("link", { name: "Relire le contenu" }).click();
  await expectAccessible(page);
  await page.getByRole("link").filter({ hasText: "12 à relire" }).first().click();
  await expectAccessible(page);
  await expectFits(page);
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  const first = page.locator("li.sheet").first();
  const [before] = await sql(`select id, explanation from "Question" where "moduleId" = $1 and position = 1`, [id]);
  await first.getByText("Corriger").click();
  const original = await first.locator("input[name=option]").nth(1).inputValue();
  await first.locator("input[name=option]").nth(1).fill(await first.locator("input[name=option]").nth(0).inputValue());
  await first.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Correction refusée")).toBeVisible();
  await page.goto(`/admin/contenu/${id}`);
  await first.getByText("Corriger").click();
  await first.locator("input[name=option]").nth(1).fill(original);
  await first.getByLabel("Explication").fill(`${before.explanation} Relu.`);
  await first.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Correction enregistrée")).toBeVisible();
  await sql(`update "Question" set explanation = $2 where id = $1`, [before.id, before.explanation]);

  await page.getByLabel(/J'ai lu la leçon et toutes les questions/).check();
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(page).toHaveURL(/contenu$/);
  expect((await sql(`select count(*)::int n from "Question" where status = 'published'`))[0].n).toBe(12);

  // One question left in any part of the offer keeps sales closed.
  for (const missing of ["exam-4", "base-verbs-1", "adv-verbs-1", "placement", "check-3"]) {
    await sql(`update "Question" set status = 'published'`);
    await sql(`update "Question" set status = 'draft' where id = (select id from "Question" where "moduleId" = $1 limit 1)`, [missing]);
    await page.goto("/acheter");
    await expect(page.getByText("n'est pas encore ouvert"), missing).toBeVisible();
  }
  await sql(`update "Question" set status = 'published'`);
});

test("the free test, then the order: the server sets the price", async () => {
  await page.goto("/");
  for (const [i, q] of quiz.entries()) {
    await expect(page.getByText(`Question ${i + 1} sur 15`)).toBeVisible();
    await page.locator("#test .option").nth(q.category === "reading" ? (q.answer + 1) % 4 : q.answer).click();
  }
  await page.locator("#offre").getByRole("button", { name: "Je commence mon mois" }).click();
  await expect(page).toHaveURL(/acheter$/);
  await expectAccessible(page);
  await expectFits(page);
  const pay = page.getByRole("button", { name: "Commander et payer 19 € par mois" });
  await pay.click();
  await expect(page).toHaveURL(/acheter$/); // the terms are required
  await page.getByLabel(/J'accepte les conditions/).check();
  await pay.click();
  await expect(page.getByText("Stripe stand-in")).toBeVisible();
  const { params } = (await stripeCalls()).findLast((c) => c.url === "/v1/checkout/sessions")!;
  expect(params).toMatchObject({ mode: "subscription", "line_items[0][price_data][recurring][interval]": "month", "line_items[0][price_data][unit_amount]": "1900", "line_items[0][price_data][currency]": "eur" });
  expect(JSON.parse(params["metadata[profile]"]!)).toEqual({ reading: 1, verbs: 0, forms: 0, linkers: 0, vocabulary: 0 });
});

test("only a signed webhook opens the access, once", async () => {
  await page.goto(`/merci?commande=cs_${run}`);
  await expect(page.getByText("On vérifie ton paiement")).toBeVisible();
  expect(await sql(`select 1 from "User"`)).toHaveLength(0);

  expect(await webhook(paidEvent(`${run}`, student), "whsec_other")).toBe(400);
  expect(await webhook(paidEvent(`u${run}`, student, { payment_status: "unpaid" }))).toBe(200);
  expect(await webhook(paidEvent(`x${run}`, student, { metadata: { product: "other" } }))).toBe(200);
  expect(await sql(`select 1 from "User"`)).toHaveLength(0);

  // Stripe may deliver the same event several times, even at once.
  expect(await Promise.all([1, 2, 3].map(() => webhook(paidEvent(`${run}`, student.toUpperCase()))))).toEqual([200, 200, 200]);
  expect(await webhook({ ...paidEvent(`${run}`, student), id: `evt_again_${run}` })).toBe(200);
  expect(await sql(`select status, amount from "Purchase"`)).toEqual([{ status: "paid", amount: 1900 }]);
  await expect.poll(() => emails(student).length).toBe(1);
  expect(emails(student)[0]!.text).toContain("19,00");
  await expect(page.getByRole("heading", { name: "Paiement confirmé" })).toBeVisible({ timeout: 15_000 });
  await expectAccessible(page);
});

test("the link logs in once, then the programme starts with the weak points", async ({ browser }) => {
  await page.goto("/programme");
  await expect(page).toHaveURL(/connexion$/);
  const link = linkIn(emails(student)[0]!.text);
  await page.goto(link);
  await expectAccessible(page);
  await page.getByRole("button", { name: "Ouvrir mon programme" }).click();
  await expect(page.getByRole("heading", { name: "Quand passes-tu le TOEIC ?" })).toBeVisible();
  await expectAccessible(page);
  const other = await (await browser.newContext({ baseURL: "http://localhost:3001" })).newPage();
  await other.goto(link);
  await other.getByRole("button", { name: "Ouvrir mon programme" }).click();
  await expect(other.getByText("a expiré ou a déjà servi")).toBeVisible();
  await other.close();

  await page.getByLabel(/Date du test/).fill(new Date(Date.now() + 12 * 86400_000).toISOString().slice(0, 10));
  await page.getByLabel(/rappel par email/).check();
  await page.getByRole("button", { name: "Voir mon programme" }).click();

  await expect(page.getByRole("heading", { name: "Par où commencer ?" })).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole("button", { name: "Commencer le test" }).click();
  // Easy ones right, both intermediate reading questions and all the hard ones wrong.
  await answerTest("placement", (q) => q.difficulty === 1 || (q.difficulty === 2 && !["placement-13", "placement-14"].includes(q.id)));
  await expect(page.getByRole("heading", { name: "Ton niveau : Intermédiaire" })).toBeVisible();
  await expect(page.getByText("14 bonnes réponses sur 24")).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  expect(await sql(`select 1 from "ReviewItem"`)).toHaveLength(0);
  await page.getByRole("link", { name: "Voir mon programme" }).click();
  await expect(page.getByRole("heading", { name: "Ta séance du jour" })).toBeVisible();
  await expect(page.getByText("Niveau : Intermédiaire")).toBeVisible();
  await expect(page.locator("ol a").first()).toContainText("Lecture");
  await expect(page.getByText("0 / 30")).toBeVisible();
  await expect(page.getByText("2 séances par jour").first()).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
});

test("a session: the answer stays secret, errors come back, progress survives", async () => {
  await page.getByRole("link", { name: "Commencer", exact: true }).click();
  const html = await page.content();
  const [open] = await sql(`select id, "questionIds" ids, "moduleId" m from "StudyRun" where "completedAt" is null`);
  for (const { explanation } of await sql(`select explanation from "Question" where "moduleId" = $1`, [open.m])) expect(html).not.toContain(explanation.slice(0, 30));
  await expectAccessible(page);
  await page.getByRole("button", { name: "Commencer les questions" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Revoir la leçon" }).click();
  await page.getByRole("button", { name: "Reprendre les questions" }).click();
  await expect(page.getByText("1 sur 12")).toBeVisible();

  for (const [i, id] of open.ids.entries()) {
    if (i === 3) {
      await page.reload();
      await expect(page.getByText("4 sur 12")).toBeVisible();
    }
    const answer = await answerOf(id);
    await page.locator(".option").nth(i === 0 ? (answer + 1) % 4 : answer).click();
    await expect(page.getByRole("status")).toContainText(i === 0 ? "À revoir." : "Juste.");
    if (i === 0) { await expect(page.getByText("Bonne réponse")).toBeVisible(); await expectAccessible(page); }
    await page.getByRole("button", { name: i === 11 ? "Voir mon résultat" : "Question suivante" }).click();
  }
  await expect(page.getByText("11 sur 12")).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  expect(await sql(`select "questionId", step from "ReviewItem"`)).toEqual([{ questionId: open.ids[0], step: 0 }]);
  await page.getByRole("link", { name: "Retour au programme" }).click();
  await expect(page.getByText("1 / 30")).toBeVisible();

  // The next day.
  await sql(`update "ReviewItem" set "dueOn" = current_date - 1`);
  await page.goto("/programme/revision");
  await expect(page.getByText("Déjà ratée : on la revoit")).toBeVisible();
  await page.locator(".option").nth(await answerOf(open.ids[0])).click();
  await page.getByRole("button", { name: "Voir mon résultat" }).click();
  await expect(page.getByText("1 sur 1")).toBeVisible();
  expect(await sql(`select step from "ReviewItem"`)).toEqual([{ step: 1 }]);
  await page.goto("/programme/revision");
  await expect(page.getByText("Rien à revoir aujourd'hui")).toBeVisible();
  await expectAccessible(page);

  // Someone else's or an unknown sitting is refused.
  const status = (body: object) => page.evaluate(async (b) => (await fetch("/api/answer", { method: "POST", body: JSON.stringify(b) })).status, body);
  expect(await status({ runId: "other", questionId: open.ids[0], choice: 0, durationMs: 1 })).toBe(404);
  expect(await status({ runId: open.id, questionId: "exam-1-001", choice: 0, durationMs: 1 })).toBe(404);
});

test("listening: the sound is read, and answering early is not an error", async () => {
  await page.goto("/programme/seance/listening-1");
  await page.getByRole("button", { name: "Commencer les questions" }).click();
  const [{ ids }] = await sql(`select "questionIds" ids from "StudyRun" where "moduleId" = 'listening-1'`);
  await page.getByRole("button", { name: "Écouter" }).click();
  await expect(page.getByRole("button", { name: "Réécouter" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said.length)).toBeGreaterThan(1);
  await page.evaluate(() => { (window as unknown as { slow: boolean }).slow = true; });
  await page.getByRole("button", { name: "Réécouter" }).click();
  await expect(page.getByRole("button", { name: "Lecture en cours…" })).toBeVisible();
  await page.locator(".option").nth(await answerOf(ids[0])).click();
  await expect(page.getByRole("status")).toContainText("Juste.");
  await expect(page.getByText("n'a pas pu être lu")).toHaveCount(0);
  await expectAccessible(page);
});

test("a full mock exam, with the server's clock", async () => {
  await page.goto("/programme/examen/exam-1");
  await expectAccessible(page);
  await page.getByRole("button", { name: "Commencer le Listening" }).click();
  await expect(page.getByRole("timer")).toContainText(/4[45]:/);
  await expectAccessible(page);
  await expectFits(page);
  const html = await page.content();
  for (const { explanation } of await sql(`select explanation from "Question" where "moduleId" = 'exam-1'`)) expect(html).not.toContain(explanation.slice(0, 30));
  await expect(page.locator("img")).toHaveJSProperty("naturalWidth", 480);

  await page.getByRole("button", { name: "Écouter" }).click();
  await expect(page.getByRole("button", { name: "Déjà écouté" })).toBeDisabled();
  const ids = (await sql(`select id, answer from "Question" where "moduleId" = 'exam-1' order by position`)) as { id: string; answer: number }[];
  await page.locator(".option").nth(ids[0]!.answer).click();
  await expect.poll(async () => (await sql(`select answers from "ExamAttempt"`))[0].answers).toEqual({ [ids[0]!.id]: ids[0]!.answer });
  await page.reload();
  await expect(page.getByText(/question 2 sur 100/)).toBeVisible();
  await page.getByRole("button", { name: "Précédente" }).click();
  await expect(page.locator(".option").nth(ids[0]!.answer)).toHaveAttribute("aria-pressed", "true");

  // Part 3: three questions share one recording and one page.
  await page.getByText(/Toutes les questions/).click();
  await page.getByRole("button", { name: /^Question 33,/ }).click();
  await expect(page.getByText(/questions 32 à 34 sur 100/)).toBeVisible();
  await expect(page.locator(".option")).toHaveCount(12);
  await page.getByRole("button", { name: "Écouter" }).click();
  await page.getByRole("button", { name: "Suivante" }).click();
  await page.getByRole("button", { name: "Précédente" }).click();
  await expect(page.getByRole("button", { name: "Déjà écouté" })).toBeDisabled();
  await expectAccessible(page);

  const [{ id: attemptId }] = await sql(`select id from "ExamAttempt"`);
  const send = (body: object) => page.evaluate(async (b) => (await fetch("/api/exam", { method: "POST", body: JSON.stringify(b) })).status, { attemptId, ...body });
  expect(await send({ action: "answer", questionId: ids[150]!.id, choice: 0 })).toBe(409); // Reading during Listening
  // Quick answers at the same time must all be kept.
  expect(await Promise.all(ids.slice(1, 40).map((q) => send({ action: "answer", questionId: q.id, choice: q.answer })))).toEqual(Array(39).fill(200));

  // An answer that cannot be sent is announced, then sent again.
  await page.route("**/api/exam", (route) => route.abort());
  await page.locator(".option").first().click();
  await expect(page.getByText("1 réponse non enregistrée")).toBeVisible();
  await page.unroute("**/api/exam");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("non enregistrée")).toHaveCount(0);
  await sql(`update "ExamAttempt" set answers = answers || jsonb_build_object($1::text, $2::int)`, [ids[31]!.id, ids[31]!.answer]);

  // Time is up while the page is closed.
  await sql(`update "ExamAttempt" set "listeningStartedAt" = now() - interval '46 minutes'`);
  expect(await send({ action: "answer", questionId: ids[60]!.id, choice: 0 })).toBe(409);
  await page.reload();
  await expect(page.getByText("Le Listening est terminé")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Commencer le Reading" }).click();
  await expect(page.getByRole("timer")).toContainText(/7[45]:/);
  await page.locator(".option").nth(ids[100]!.answer).click();
  await expect.poll(async () => Object.keys((await sql(`select answers from "ExamAttempt"`))[0].answers).length).toBe(41);
  await page.getByText(/Toutes les questions/).click();
  await page.getByRole("button", { name: /^Question 98,/ }).click();
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole("button", { name: "Terminer l'examen" }).click();
  await expect(page.getByText("Il reste 99 questions sans réponse")).toBeVisible();
  await page.getByRole("button", { name: "Terminer l'examen" }).click();

  await expect(page.getByText("exam blanc 1 : ton résultat", { exact: false }).or(page.getByRole("heading", { name: /ton résultat/ })).first()).toBeVisible();
  await expect(page.getByText(/40 sur 100/)).toBeVisible();
  await expect(page.getByText(/1 sur 100/)).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  await page.locator("summary").filter({ hasText: "Sans réponse" }).first().click();
  await expect(page.getByText("Bonne réponse")).toBeVisible();
  await expectAccessible(page);
  await page.goto("/programme");
  await expect(page.getByText(/Estimation : \d+ à \d+ sur 990/)).toBeVisible();

  // Taking it again needs a second, clear step.
  await page.goto("/programme/examen/exam-1");
  await page.getByText("Refaire cet examen").click();
  await page.getByRole("button", { name: "Recommencer le Listening" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await sql(`update "ExamAttempt" set "listeningStartedAt" = now() - interval '3 hours', "readingStartedAt" = now() - interval '2 hours' where "finishedAt" is null`);
  await page.reload();
  await expect(page.getByRole("heading", { name: /ton résultat/ })).toBeVisible();
});

test("the end-of-level test opens after every session, and names those to do again", async () => {
  await page.goto("/programme/bilan");
  await expect(page).toHaveURL(/programme$/);
  await sql(`insert into "StudyRun"(id, "userId", "moduleId", "completedAt") select 'done-' || m.id, u.id, m.id, now() from "Module" m, "User" u where m.kind = 'unit' and u.email = $1`, [student]);
  await page.goto("/programme");
  await page.getByRole("link", { name: "Passer le test de fin de niveau" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Commencer le test" }).click();
  let left = 7;
  await answerTest("check-2", () => left-- <= 0);
  await expect(page.getByText("23 sur 30")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Les séances à refaire" })).toBeVisible();
  await expect(page.locator("main li")).toHaveCount(7);
  await expectAccessible(page);
  await expectFits(page);
  await page.getByRole("button", { name: "Refaire le test" }).click();
  await answerTest("check-2", () => true);
  await expect(page.getByRole("heading", { name: "Niveau Intermédiaire réussi" })).toBeVisible();
  await expectFits(page);
  await page.getByRole("button", { name: "Passer au niveau Avancé" }).click();
  await expect(page.getByText("Niveau : Avancé")).toBeVisible();
  await page.goto("/programme/bilan");
  await page.getByRole("button", { name: "Commencer le test" }).click();
  await answerTest("check-3", () => true);
  await expect(page.getByRole("heading", { name: "Niveau Avancé réussi" })).toBeVisible();
  // It is the last level.
  await expect(page.getByRole("button", { name: /Passer au niveau/ })).toHaveCount(0);
  await page.goto("/programme/niveau");
  await expect(page.getByRole("radio")).toHaveCount(3);

  await page.getByRole("radio", { name: /Les bases/ }).check();
  await page.locator("form", { has: page.getByRole("radio") }).getByRole("button").click();
  await expect(page.getByText("Niveau : Les bases")).toBeVisible();
  await expectFits(page);
  await page.getByRole("link", { name: "Passer le test de fin de niveau" }).click();
  await page.getByRole("button", { name: "Commencer le test" }).click();
  await answerTest("check-1", () => true);
  await expect(page.getByRole("heading", { name: "Niveau Les bases réussi" })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Passer au niveau Intermédiaire" }).click();
  await expect(page.getByText("Niveau : Intermédiaire")).toBeVisible();
  await sql(`delete from "StudyRun" where id like 'done-%' or "moduleId" in ('check-1', 'check-2', 'check-3')`);
});

test("every student page fits a phone in dark mode and a computer", async () => {
  for (const [colorScheme, viewport] of [["dark", { width: 360, height: 740 }], ["light", { width: 1280, height: 800 }]] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize(viewport);
    for (const path of ["/", "/acheter", "/programme", "/programme/niveau", "/programme/seance/reading-1", "/programme/examen/exam-1", "/programme/examen/exam-2", "/compte", "/retractation", "/resiliation", "/admin", "/admin/contenu"]) {
      await page.goto(path);
      await expectAccessible(page);
      await expectFits(page);
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 360, height: 740 });
});

test("reminders: once a day, and one click stops them", async ({ request }) => {
  const cron = async (secret: string) => request.post("/api/cron", { headers: { Authorization: `Bearer ${secret}` } });
  expect((await cron("wrong")).status()).toBe(401);
  expect(await (await cron(CRON_SECRET)).json()).toEqual({ reminders: 0, endings: 0 }); // worked today
  await sql(`update "StudyRun" set "completedAt" = now() - interval '2 days' where "completedAt" is not null`);
  expect(await (await cron(CRON_SECRET)).json()).toEqual({ reminders: 1, endings: 0 });
  expect(await (await cron(CRON_SECRET)).json()).toEqual({ reminders: 0, endings: 0 });
  expect(emails(student).at(-1)!.subject).toContain("séance");
  await sql(`update "Purchase" set "accessUntil" = now() + interval '3 days'`);
  expect(await (await cron(CRON_SECRET)).json()).toEqual({ reminders: 0, endings: 0 }); // it renews
  await sql(`update "Purchase" set cancelled = true`);
  expect(await (await cron(CRON_SECRET)).json()).toEqual({ reminders: 0, endings: 1 });
  expect((await request.post("/api/reminders?token=x.y")).status()).toBe(400);
});

test("the legal pages are complete, and old addresses and accounts are deleted, not the sales", async ({ request }) => {
  for (const path of ["mentions-legales", "confidentialite", "cgv", "cookies", "retractation", "resiliation"]) {
    const html = await (await request.get(`/${path}`)).text();
    expect(html).not.toContain("À COMPLÉTER");
    if (path === "cgv") expect(html).toContain("Test GUARANTEE");
  }
  const old = "now() - interval '13 months'";
  await sql(`insert into "Lead" (id, email, "consentText", "consentAt", "unsubscribeToken") values ('old', 'old@example.com', 'x', ${old}, 'old'), ('new', 'new@example.com', 'x', now(), 'new')`);
  await sql(`insert into "User" (id, email, "createdAt") values ('old', 'old-buyer@example.com', ${old}), ('back', 'back@example.com', ${old})`);
  await sql(`insert into "Purchase" (id, "userId", "stripeSessionId", amount, currency, "termsAcceptedAt", "accessUntil") values
    ('old', 'old', 'cs_old', 1900, 'eur', ${old}, ${old}), ('b1', 'back', 'cs_b1', 1900, 'eur', ${old}, ${old}), ('b2', 'back', 'cs_b2', 1900, 'eur', now(), now() - interval '1 day')`);
  try {
    expect((await request.post("/api/cron", { headers: { Authorization: `Bearer ${CRON_SECRET}` } })).status()).toBe(200);
    expect(await sql(`select id from "Lead" where id in ('old', 'new')`)).toEqual([{ id: "new" }]);
    expect(await sql(`select id from "User" where id in ('old', 'back')`)).toEqual([{ id: "back" }]);
    expect(await sql(`select "userId" from "Purchase" where id = 'old'`)).toEqual([{ userId: null }]);
  } finally {
    await sql(`delete from "Purchase" where id in ('old', 'b1', 'b2')`);
    await sql(`delete from "User" where id in ('old', 'back')`);
    await sql(`delete from "Lead" where id in ('old', 'new')`);
  }
});

test("cancelling takes two clicks, keeps the paid month, and can be taken back", async () => {
  await sql(`update "Purchase" set cancelled = false, "accessUntil" = now() + interval '20 days'`);
  await page.goto("/acheter");
  await expect(page.getByText("Tu es déjà abonné")).toBeVisible();
  await page.goto("/compte");
  await expect(page.getByText("Prochain paiement le")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Résilier mon abonnement" }).click();
  await page.locator("summary", { hasText: "Résilier mon abonnement" }).click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Confirmer la résiliation" }).click();
  await expect(page.getByText("Ton abonnement est résilié")).toBeVisible();
  await expectAccessible(page);
  await expectFits(page);
  expect((await stripeCalls()).at(-1)).toMatchObject({ url: `/v1/subscriptions/sub_${run}`, params: { cancel_at_period_end: "true" } });
  expect(emails(student).at(-1)!.subject).toContain("résilié");
  await page.goto("/programme");
  await expect(page.getByText("Accès jusqu'au")).toBeVisible();

  await page.goto("/resiliation");
  await page.getByRole("button", { name: /Reprendre mon abonnement/ }).click();
  await expect(page.getByText("Ton abonnement continue")).toBeVisible();
  expect(await sql(`select cancelled from "Purchase"`)).toEqual([{ cancelled: false }]);

  // When Stripe does not answer, the student is told and the owner too; the account is not deleted either.
  await subscriptionBecomes(`sub_${run}`, { down: true });
  await page.locator("summary", { hasText: "Résilier mon abonnement" }).click();
  await page.getByRole("button", { name: "Confirmer la résiliation" }).click();
  await expect(page.getByText("n'a pas pu être enregistrée")).toBeVisible();
  expect(emails("owner@example.com").at(-1)!.subject).toContain("Résiliation");
  await page.goto("/compte");
  await page.getByText("Supprimer mon compte").first().click();
  await page.getByLabel("Je veux supprimer mon compte.").check();
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await expect(page.getByText("rien n'a été supprimé")).toBeVisible();
});

test("a new month: refused, the access pauses; paid, it opens again", async () => {
  const id = `sub_${run}`;
  const invoice = { parent: { subscription_details: { subscription: id } }, billing_reason: "subscription_cycle", hosted_invoice_url: "http://localhost:4242/invoice" };
  await subscriptionBecomes(id, { status: "past_due", unpaid: true, items: period(-1, 29) }, "invoice.payment_failed", invoice);
  expect(emails(student).at(-1)!.text).toContain("http://localhost:4242/invoice");
  await page.goto("/programme");
  await expect(page).toHaveURL(/compte$/);
  await expect(page.getByRole("link", { name: "Payer ce mois" })).toHaveAttribute("href", "http://localhost:4242/invoice");
  await expectAccessible(page);

  await subscriptionBecomes(id, { items: period(-1, 29) }, "invoice.paid", invoice);
  await page.goto("/programme");
  await expect(page.getByText("Prochain paiement le")).toBeVisible();
  expect(await sql(`select "unpaidInvoiceUrl" url, ("accessUntil" > now() + interval '28 days') open from "Purchase"`)).toEqual([{ url: null, open: true }]);

  // An unknown subscription, from another product for instance, changes nothing.
  await subscriptionBecomes("sub_unknown", {});
});

test("the end of the access closes the programme but not the account", async () => {
  await sql(`update "Purchase" set "accessUntil" = now() - interval '1 minute'`);
  await page.goto("/programme/seance/reading-1");
  await expect(page).toHaveURL(/compte$/);
  await expect(page.getByText("Tu n'as pas d'accès en cours")).toBeVisible();
  expect(await page.evaluate(async () => (await fetch("/api/answer", { method: "POST", body: "{}" })).status)).toBe(401);
  await sql(`update "Purchase" set "accessUntil" = now() + interval '50 days'`);
});

test("goal, export, login, and refund in Stripe", async ({ browser }) => {
  await page.goto("/compte");
  await page.getByLabel(/Date du test/).fill("2020-01-01");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Choisis une date à venir")).toBeVisible();
  await page.getByLabel(/Date du test/).fill("");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("C'est enregistré")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Télécharger mes données" }).click();
  const data = readFileSync(await (await download).path(), "utf8");
  expect(data).toContain(student);
  expect(data).not.toMatch(/hash/i);

  const friend = `friend-${run}@example.com`;
  expect(await webhook(paidEvent(`f${run}`, friend))).toBe(200);
  const other = await (await browser.newContext({ baseURL: "http://localhost:3001" })).newPage();
  await logInAs(other, friend);
  await expect(other.getByRole("heading", { name: "Quand passes-tu le TOEIC ?" })).toBeVisible();
  const refund = (refunded: boolean, id: string) => webhook({ id: `evt_${id}${run}`, object: "event", type: "charge.refunded", data: { object: { object: "charge", payment_intent: `pi_f${run}`, refunded } } });
  await refund(false, "partial");
  await other.reload();
  await expect(other.getByRole("heading", { name: "Quand passes-tu le TOEIC ?" })).toBeVisible();
  await refund(true, "full");
  expect((await stripeCalls()).filter((c) => c.method === "DELETE" && c.url === `/v1/subscriptions/sub_f${run}`)).toHaveLength(1);
  await other.goto("/programme");
  await expect(other).toHaveURL(/compte$/);
  // Unknown address: same message, no email.
  await other.getByRole("button", { name: "Se déconnecter" }).click();
  await other.getByLabel("Ton email").fill(`nobody-${run}@example.com`);
  await other.getByRole("button", { name: "Recevoir mon lien" }).click();
  await expect(other.getByRole("status")).toContainText("Si un compte existe");
  expect(emails(`nobody-${run}@example.com`)).toEqual([]);
  await other.close();
});

test("withdrawal in two clicks, refunded and confirmed by email", async ({ browser }) => {
  await page.goto("/compte");
  await page.getByRole("main").getByRole("link", { name: /Me rétracter/ }).click();
  await page.getByText("Renoncer au contrat ici").click();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Confirmer la rétractation" }).click();
  await expect(page.getByText("Ta rétractation est enregistrée")).toBeVisible();
  const calls = await stripeCalls();
  expect(calls.filter((c) => c.method === "DELETE" && c.url === `/v1/subscriptions/sub_${run}`)).toHaveLength(1);
  expect(calls.filter((c) => c.url === "/v1/refunds" && c.params.payment_intent === `pi_${run}`)).toHaveLength(1);
  expect(emails(student).at(-1)!.subject).toContain("rétractation");
  await page.goto("/programme");
  await expect(page).toHaveURL(/compte$/);

  // When Stripe refuses, the declaration still counts and the owner is told.
  const third = `third-${run}@example.com`;
  await webhook(paidEvent(`t${run}`, third, { subscription: "sub_broken" }));
  const other = await (await browser.newContext({ baseURL: "http://localhost:3001" })).newPage();
  await logInAs(other, third);
  await other.goto("/retractation");
  await other.getByText("Renoncer au contrat ici").click();
  await other.getByRole("button", { name: "Confirmer la rétractation" }).click();
  await expect(other.getByText("Ta rétractation est enregistrée")).toBeVisible();
  expect(await sql(`select status from "Purchase" where "stripeSessionId" = $1`, [`cs_t${run}`])).toEqual([{ status: "refund_failed" }]);
  expect(emails("owner@example.com").at(-1)!.subject).toContain("à la main");
  await other.close();
});

test("deleting the account removes the person and keeps the sale", async () => {
  await page.goto("/compte");
  await page.getByText("Supprimer mon compte").first().click();
  await page.getByLabel("Je veux supprimer mon compte.").check();
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await expect(page.getByText("Ton compte et tes réponses sont supprimés")).toBeVisible();
  expect(await sql(`select 1 from "User" where email = $1`, [student])).toHaveLength(0);
  expect(await sql(`select "userId" from "Purchase" where "stripeSessionId" = $1`, [`cs_${run}`])).toEqual([{ userId: null }]);
  await page.goto("/admin");
  await expect(page.getByText("Compte supprimé")).toBeVisible();
  await expect(page.getByText("À REMBOURSER À LA MAIN")).toBeVisible();
});

test("no error in the browser during all of this", () => {
  expect(errors).toEqual([]);
});

test("questions sent to the site need the secret, and sending them again changes nothing", async ({ request }) => {
  const files = readdirSync("content/units");
  const data = JSON.parse(readFileSync(`content/units/${files[0]}`, "utf8"));
  const send = (secret: string, body: unknown) => request.post("/api/content", { headers: { Authorization: `Bearer ${secret}` }, data: body as object });
  expect((await send("wrong", data)).status()).toBe(401);
  expect((await send(CRON_SECRET, { id: "broken" })).status()).toBe(400);
  expect((await (await send(CRON_SECRET, data)).json()).changed).toBe(0);
});
