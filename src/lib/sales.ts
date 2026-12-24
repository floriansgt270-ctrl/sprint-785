import "server-only";
import { contentReady } from "./content";

/** Money is taken only when everything promised on the page exists. */
export async function salesOpen() {
  const { SALES_OPEN, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SITE_URL } = process.env;
  if (SALES_OPEN !== "true" || !STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET || !SITE_URL) return false;
  try {
    return await contentReady();
  } catch (error) {
    console.error("Cannot check the content:", error);
    return false;
  }
}
