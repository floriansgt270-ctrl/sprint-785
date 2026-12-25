import { expect, test, type Page } from "@playwright/test";
import { questions } from "../../src/content/questions";
import { expectAccessible, sql } from "./helpers";

/** Records what the page sends to Meta, without reaching Meta. */
async function watchMeta(page: Page) {
  const calls: string[] = [];
  await page.route(/facebook\.(net|com)/, (route) => {
    calls.push(route.request().url());
    return route.fulfill({ contentType: "text/javascript", body: "" });
  });
  return calls;
}

async function takeTest(page: Page) {
  for (const [i, q] of questions.entries()) {
    await expect(page.getByText(`Question ${i + 1} sur 15`)).toBeVisible();
    await page.locator("#test .option").nth(q.answer).click();
  }
  await expect(page.getByTestId("range")).toHaveText("415 à 495");
}

test("accepting: test, purchase intent, email, ad attribution, admin, unsubscribe", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  const meta = await watchMeta(page);
  const ad = `ad-${Date.now()}`;
  const email = `${ad}@example.com`;
  await page.goto(`/?utm_source=instagram&utm_campaign=c1&utm_content=${ad}`);
  await expect(page.getByRole("button", { name: "Accepter" })).toBeVisible();
  expect(meta).toEqual([]);
  await page.getByRole("button", { name: "Accepter" }).click();
  await expect.poll(() => meta.length).toBeGreaterThan(0);

  await takeTest(page);
  await page.getByRole("button", { name: "Je commence mon mois" }).click();
  await page.getByLabel("Ton email").fill(email);
  await page.getByLabel(/J'accepte de recevoir/).check();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Me prévenir" }).click();
  await expect(page.getByRole("status")).toContainText("C'est noté");

  const [lead] = await sql(`select * from "Lead" where email = $1`, [email]);
  expect(lead).toMatchObject({ utmContent: ad, scoreLow: 415, scoreHigh: 495 });
  await expect.poll(async () => (await sql(`select event from "ConsentedEvent" where "utmContent" = $1`, [ad])).map((r) => r.event).sort())
    .toEqual(["BuyClick", "Lead", "PageView", "TestComplete", "TestStart"]);
  const queued = await page.evaluate(() => (window as unknown as { fbq: { queue: string[][] } }).fbq.queue.map((a) => a[1]));
  expect(queued).toEqual(["000000000000000", "PageView", "TestStart", "TestComplete", "BuyClick", "Lead"]);

  await page.goto("/admin");
  await expect(page.getByText(email)).toHaveCount(0);
  await page.getByLabel("Mot de passe").fill(process.env.ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("row", { name: new RegExp(`c1 / ${ad} 1 1 1 1 1 0`) })).toBeVisible();
  await expect(page.getByRole("cell", { name: email })).toBeVisible();

  await page.goto(`/unsubscribe?token=${lead.unsubscribeToken}`);
  expect(await sql(`select 1 from "Lead" where email = $1`, [email])).toHaveLength(1);
  await page.getByRole("button", { name: "Supprimer mon adresse" }).click();
  await expect(page.getByText("Ton adresse a été supprimée")).toBeVisible();
  expect(await sql(`select 1 from "Lead" where email = $1`, [email])).toHaveLength(0);
  expect(errors).toEqual([]);
});

test("refusing: nothing for Meta, nothing per visitor", async ({ page }) => {
  const meta = await watchMeta(page);
  const ad = `refused-${Date.now()}`;
  const events: string[] = [];
  page.on("request", (r) => r.url().endsWith("/api/events") && events.push(r.postData()!));
  await page.goto(`/?utm_content=${ad}`);
  await page.getByRole("button", { name: "Refuser" }).click();
  await takeTest(page);
  await page.getByRole("button", { name: "Je commence mon mois" }).click();
  await page.getByLabel("Ton email").fill(`${ad}@example.com`);
  await page.getByLabel(/J'accepte de recevoir/).check();
  await page.getByRole("button", { name: "Me prévenir" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(meta).toEqual([]);
  expect(events.map((e) => JSON.parse(e))).toEqual(["PageView", "TestStart", "TestComplete", "BuyClick", "Lead"].map((event) => ({ event })));
  expect(await sql(`select "utmContent" from "Lead" where email = $1`, [`${ad}@example.com`])).toEqual([{ utmContent: null }]);
  expect(await page.context().cookies()).toEqual([]);
});

test("keeps progress after a reload, shows the chosen answer, ends at zero", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Refuser" }).click();
  await page.locator("#test .option").nth(1).click();
  await page.locator("#test .option").nth(2).click();
  await page.reload();
  await expect(page.getByText("Question 3 sur 15")).toBeVisible();
  await page.getByRole("button", { name: "Question précédente" }).click();
  await expect(page.locator("#test .option").nth(2)).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward("05:01");
  await expect(page.getByText("Test terminé")).toBeVisible();
  await expect(page.locator("#result")).toContainText("13 questions sans réponse");
});

test("the question card keeps the same size on every screen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Refuser" }).click();
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => localStorage.removeItem("quiz-v1"));
    await page.reload();
    const heights = new Set<number>();
    for (const [i] of questions.entries()) {
      await expect(page.getByText(`Question ${i + 1} sur 15`)).toBeVisible();
      heights.add(Math.round((await page.locator("#test").boundingBox())!.height));
      if (i < 14) await page.locator("#test .option").first().click();
    }
    expect([...heights], `${width} px`).toHaveLength(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("works with the keyboard only", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Refuser" }).focus();
  await page.keyboard.press("Enter");
  await page.locator("#test .option").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Question 2 sur 15")).toBeVisible();
  // The next frame puts the focus on the new question.
  await expect(page.locator("#test h2:focus, #test h3:focus, #test [tabindex='-1']:focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(page.locator("#test .option").first()).toBeFocused();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page is accessible and fits 360 px (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const path of ["/", "/mentions-legales", "/confidentialite", "/cookies", "/cgv", "/connexion", "/retractation", "/acheter", "/merci", "/nexiste-pas", "/admin", "/unsubscribe?token=x"]) {
      await page.goto(path);
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    }
    await page.goto("/");
    await page.getByRole("button", { name: "Refuser" }).click();
    await takeTest(page);
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}

test("refuses forged requests and unauthenticated admin access", async ({ request, page }) => {
  const data = { email: "x@example.com", consent: true };
  expect((await request.post("/api/leads", { data })).status()).toBe(403);
  expect((await request.post("/api/leads", { data, headers: { Origin: "https://evil.example" } })).status()).toBe(403);
  expect((await request.post("/api/events", { data: { event: "Fake" }, headers: { Origin: "http://localhost:3000" } })).status()).toBe(400);
  await page.context().addCookies([{ name: "admin", value: "9999999999999.forged", url: "http://localhost:3000/admin" }]);
  await page.goto("/admin");
  await expect(page.getByLabel("Mot de passe")).toBeVisible();
});

test("students can log in from the home page even while sales are closed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Espace élève" }).click();
  await expect(page).toHaveURL(/connexion$/);
});
