import { db } from "@/lib/db";

// The secret token is the authorisation: mail apps call this from anywhere (RFC 8058).
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (token) await db().lead.deleteMany({ where: { unsubscribeToken: token } });
  return new Response("Ton adresse a été supprimée. Tu peux fermer cette page.", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
