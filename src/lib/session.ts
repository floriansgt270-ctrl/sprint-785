import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./db";
import { newToken, sha256 } from "./signing";

const COOKIE = "session";
const LOGIN_MINUTES = 20;
const SESSION_DAYS = 60;

/** Link sent by email. Opening it shows a button; only the button uses the token. */
export async function createLoginLink(userId: string, minutes = LOGIN_MINUTES) {
  const token = newToken();
  await db().loginToken.create({ data: { hash: sha256(token), userId, expiresAt: new Date(Date.now() + minutes * 60_000) } });
  return `${process.env.SITE_URL}/connexion/valider?token=${token}`;
}

export async function redeemLoginToken(token: string) {
  const hash = sha256(token);
  const found = await db().loginToken.findUnique({ where: { hash } });
  if (!found || found.expiresAt < new Date()) return false;
  // Two simultaneous clicks: only one deletes the row.
  if ((await db().loginToken.deleteMany({ where: { hash } })).count !== 1) return false;
  const session = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600_000);
  await db().authSession.create({ data: { hash: sha256(session), userId: found.userId, expiresAt } });
  (await cookies()).set(COOKIE, session, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt, secure: process.env.NODE_ENV === "production",
  });
  return true;
}

export async function endSession() {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (value) await db().authSession.deleteMany({ where: { hash: sha256(value) } });
  jar.delete(COOKIE);
}

/** The logged-in student, with the end of their paid access (null when there is none left). */
export const getViewer = cache(async () => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const session = await db().authSession.findUnique({
    where: { hash: sha256(value) },
    include: { user: { include: { purchases: { where: { status: "paid" }, orderBy: { accessUntil: "desc" }, take: 1 } } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const { purchases, ...user } = session.user;
  const until = purchases[0]?.accessUntil ?? null;
  return { user, accessUntil: until && until > new Date() ? until : null };
});

export async function requireUser() {
  return (await getViewer()) ?? redirect("/connexion");
}

export async function requireAccess() {
  const viewer = await requireUser();
  if (!viewer.accessUntil) redirect("/compte");
  return { user: viewer.user, accessUntil: viewer.accessUntil };
}
