// Plays the part of Stripe's API for the end-to-end tests. Nothing leaves the machine.
import { createServer } from "node:http";

const calls = [];
const subscriptions = new Map();
const MONTH = 30 * 24 * 3600;

/** sub_x is active, paid by pi_x, until a test or the site changes it. */
function subscription(id) {
  const now = Math.floor(Date.now() / 1000);
  const { unpaid, ...changes } = subscriptions.get(id) ?? {};
  return {
    id, object: "subscription", status: "active", cancel_at_period_end: false, cancel_at: null, ended_at: null,
    items: { object: "list", data: [{ id: "si_test", current_period_start: now, current_period_end: now + MONTH }] },
    latest_invoice: {
      id: "in_test", object: "invoice", hosted_invoice_url: "http://localhost:4242/invoice",
      payments: { object: "list", data: unpaid ? [] : [{ status: "paid", payment: { type: "payment_intent", payment_intent: id.replace("sub_", "pi_") } }] },
    },
    ...changes,
  };
}

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const json = (data, status = 200) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  const refuse = (message) => json({ error: { type: "invalid_request_error", message } }, 400);
  if (request.url === "/calls") return json(calls);
  const [, test, id] = /^\/(test|v1)\/subscriptions\/(\w+)/.exec(request.url) ?? [];
  if (test === "test") return json(subscriptions.set(id, JSON.parse(body)).get(id));
  if (id && request.method !== "GET" && subscriptions.get(id)?.down) return refuse("Stripe is down");
  if (request.method !== "GET") calls.push({ method: request.method, url: request.url, params: Object.fromEntries(new URLSearchParams(body)) });
  if (id) {
    const before = subscriptions.get(id) ?? {};
    if (request.method === "DELETE") subscriptions.set(id, { ...before, status: "canceled", ended_at: Math.floor(Date.now() / 1000) });
    if (request.method === "POST") subscriptions.set(id, { ...before, cancel_at_period_end: new URLSearchParams(body).get("cancel_at_period_end") === "true" });
    return json(subscription(id));
  }
  if (request.url === "/v1/checkout/sessions") return json({ id: "cs_test", object: "checkout.session", url: "http://localhost:4242/pay" });
  if (request.url === "/v1/refunds") return body.includes("pi_broken") ? refuse("No such payment") : json({ id: "re_test", object: "refund" });
  response.writeHead(200, { "Content-Type": "text/html" }).end("<h1>Stripe stand-in</h1>");
}).listen(4242);
