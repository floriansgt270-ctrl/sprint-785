// Plays the part of Stripe's API for the end-to-end tests. Nothing leaves the machine.
import { createServer } from "node:http";

const calls = [];
createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const json = (data, status = 200) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  if (request.url === "/calls") return json(calls);
  if (request.method === "POST") calls.push({ url: request.url, params: Object.fromEntries(new URLSearchParams(body)) });
  if (request.url === "/v1/checkout/sessions") return json({ id: "cs_test", object: "checkout.session", url: "http://localhost:4242/pay" });
  if (request.url === "/v1/refunds") {
    return body.includes("pi_broken") ? json({ error: { type: "invalid_request_error", message: "No such payment" } }, 400) : json({ id: "re_test", object: "refund" });
  }
  response.writeHead(200, { "Content-Type": "text/html" }).end("<h1>Stripe stand-in</h1>");
}).listen(4242);
