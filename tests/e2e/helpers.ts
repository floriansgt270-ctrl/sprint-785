import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";
import "dotenv/config";

export async function sql(query: string, values: unknown[] = []) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(query, values)).rows;
  } finally {
    await client.end();
  }
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`), page.url()).toEqual([]);
}

export async function expectFits(page: Page) {
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), page.url()).toBeLessThanOrEqual(width);
  // The body clips what sticks out, so elements are measured too, except inside tables that scroll.
  expect(await page.evaluate((w) => [...document.querySelectorAll("body *")]
    .filter((e) => !e.closest(".overflow-x-auto") && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > w + 1)
    .map((e) => `${e.tagName} ${e.textContent?.slice(0, 40)}`), width), page.url()).toEqual([]);
}
