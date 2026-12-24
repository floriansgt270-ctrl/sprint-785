import "server-only";
import Stripe from "stripe";

export function stripe() {
  // STRIPE_API_BASE points the end-to-end tests to a local stand-in.
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  return new Stripe(process.env.STRIPE_SECRET_KEY!, base ? { host: base.hostname, port: base.port, protocol: "http" } : {});
}
