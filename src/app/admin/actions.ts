"use server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ADMIN_COOKIE, checkPassword, createSession, isValidSession, SESSION_HOURS } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { sendLaunch } from "@/lib/email";
import { salesOpen } from "@/lib/sales";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

const allow = createLimiter(5, 15 * 60_000);

export async function login(form: FormData) {
  const { ADMIN_PASSWORD, APP_SECRET } = process.env;
  if (!allow(clientIp(await headers()))) redirect("/admin?error=limit");
  if (!APP_SECRET || !checkPassword(String(form.get("password")), ADMIN_PASSWORD)) redirect("/admin?error=password");
  (await cookies()).set(ADMIN_COOKIE, createSession(APP_SECRET), {
    httpOnly: true, sameSite: "strict", path: "/admin", maxAge: SESSION_HOURS * 3600, secure: process.env.NODE_ENV === "production",
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/admin" });
  redirect("/admin");
}

/** Every action checks the session itself: an action can be called without its page. */
async function requireAdmin() {
  if (!isValidSession((await cookies()).get(ADMIN_COOKIE)?.value, process.env.APP_SECRET)) redirect("/admin");
}

export async function publishModule(moduleId: string) {
  await requireAdmin();
  await db().question.updateMany({ where: { moduleId }, data: { status: "published" } });
  redirect("/admin/contenu");
}

export async function unpublishModule(moduleId: string) {
  await requireAdmin();
  await db().question.updateMany({ where: { moduleId }, data: { status: "draft" } });
  revalidatePath(`/admin/contenu/${moduleId}`);
}

const edited = z.object({
  text: z.string().trim(), explanation: z.string().trim().min(10),
  options: z.array(z.string().trim().min(1)).min(3).max(4), answer: z.coerce.number().int().min(0),
  stimulus: z.string().trim().nullable(),
}).refine((q) => q.answer < q.options.length && new Set(q.options).size === q.options.length);

export async function saveQuestion(id: string, form: FormData) {
  await requireAdmin();
  const before = await db().question.findUnique({ where: { id }, select: { moduleId: true } });
  if (!before) redirect("/admin/contenu");
  const input = edited.safeParse({
    text: form.get("text"), explanation: form.get("explanation"), options: form.getAll("option"), answer: form.get("answer"), stimulus: form.get("stimulus"),
  });
  if (!input.success) redirect(`/admin/contenu/${before.moduleId}?etat=refus#${id}`);
  const { stimulus, ...data } = input.data;
  const question = await db().question.update({ where: { id }, data: { ...data, editedAt: new Date() } });
  if (stimulus && question.stimulusId) await db().stimulus.update({ where: { id: question.stimulusId }, data: { text: stimulus } });
  redirect(`/admin/contenu/${question.moduleId}?etat=ok#${id}`);
}

/** About 80 seconds of sending: longer, and the browser would give up waiting. */
const EMAILS_PER_CLICK = 150;

export async function notifyLeads() {
  await requireAdmin();
  if (!(await salesOpen())) redirect("/admin?error=closed");
  let sent = 0;
  for (const lead of await db().lead.findMany({ where: { notifiedAt: null }, orderBy: { consentAt: "asc" }, take: EMAILS_PER_CLICK })) {
    // Marked first, so that a second click cannot send it twice.
    const { count } = await db().lead.updateMany({ where: { id: lead.id, notifiedAt: null }, data: { notifiedAt: new Date() } });
    if (!count) continue;
    if (await sendLaunch(lead.email, lead.unsubscribeToken).catch(() => false)) sent++;
    else await db().lead.updateMany({ where: { id: lead.id }, data: { notifiedAt: null } });
    // The email provider limits the number of calls per second.
    await new Promise((r) => setTimeout(r, 550));
  }
  redirect(`/admin?sent=${sent}`);
}
