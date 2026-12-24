"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendLogin } from "@/lib/email";
import { createLimiter } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { createLoginLink, redeemLoginToken } from "@/lib/session";

const byIp = createLimiter(10, 15 * 60_000);
const byEmail = createLimiter(3, 15 * 60_000);

export async function requestLink(form: FormData) {
  const email = z.string().trim().toLowerCase().max(254).pipe(z.email()).safeParse(form.get("email"));
  if (!email.success) redirect("/connexion?etat=invalide");
  if (!byIp(clientIp(await headers())) || !byEmail(email.data)) redirect("/connexion?etat=limite");
  // After the reply, so that its delay does not tell whether the account exists.
  after(async () => {
    const user = await db().user.findUnique({ where: { email: email.data } });
    if (user) await sendLogin(user.email, await createLoginLink(user.id));
  });
  redirect("/connexion?etat=envoye");
}

export async function logIn(token: string) {
  redirect((await redeemLoginToken(token)) ? "/programme" : "/connexion?etat=expire");
}
