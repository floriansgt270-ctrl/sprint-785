"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_COOKIE, checkPassword, createSession, SESSION_HOURS } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

const allow = createLimiter(5, 15 * 60_000);
const RETENTION_MS = 390 * 24 * 3600_000; // under 13 months

export async function login(form: FormData) {
  const { ADMIN_PASSWORD, ADMIN_SECRET } = process.env;
  if (!allow(clientIp(await headers()))) redirect("/admin?error=limit");
  if (!ADMIN_SECRET || !checkPassword(String(form.get("password")), ADMIN_PASSWORD)) redirect("/admin?error=password");
  (await cookies()).set(ADMIN_COOKIE, createSession(ADMIN_SECRET), {
    httpOnly: true, sameSite: "strict", path: "/admin", maxAge: SESSION_HOURS * 3600, secure: process.env.NODE_ENV === "production",
  });
  // No scheduler in phase 1: old per-visitor rows are removed at each admin login.
  await db().consentedEvent.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}
