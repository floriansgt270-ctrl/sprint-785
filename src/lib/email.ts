import "server-only";
import { appendFile } from "node:fs/promises";
import { Resend } from "resend";
import { site } from "@/config/site";
import { frenchDate } from "./dates";
import { sign } from "./signing";

type Message = { to: string; subject: string; text: string; unsubscribeUrl?: string };

/** Returns false when nothing was sent: emails off (no key) or refused by the provider. */
export async function sendEmail({ to, subject, text, unsubscribeUrl }: Message): Promise<boolean> {
  const { RESEND_API_KEY, EMAIL_FROM, EMAIL_FILE, LEGAL_EMAIL } = process.env;
  if (EMAIL_FILE) {
    await appendFile(EMAIL_FILE, JSON.stringify({ to, subject, text }) + "\n");
    return true;
  }
  if (!RESEND_API_KEY || !EMAIL_FROM) return false;
  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: EMAIL_FROM, to, subject, text,
    ...(LEGAL_EMAIL && { replyTo: LEGAL_EMAIL }),
    ...(unsubscribeUrl && { headers: { "List-Unsubscribe": `<${unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }),
  });
  if (error) console.error("Email failed:", error.name);
  return !error;
}

const url = (path: string) => `${process.env.SITE_URL}${path}`;
const leadLinks = (token: string) => ({ page: url(`/unsubscribe?token=${token}`), oneClick: url(`/api/unsubscribe?token=${token}`) });

export function sendLeadConfirmation(to: string, token: string) {
  const links = leadLinks(token);
  return sendEmail({
    to, unsubscribeUrl: links.oneClick, subject: `${site.name} : on te prévient à l'ouverture`,
    text: `C'est noté. Tu recevras un email à l'ouverture du programme ${site.name}.\n\nSi tu n'as rien demandé ou si tu changes d'avis, supprime ton adresse ici :\n${links.page}`,
  });
}

export function sendLaunch(to: string, token: string) {
  const links = leadLinks(token);
  return sendEmail({
    to, unsubscribeUrl: links.oneClick, subject: `${site.name} est ouvert`,
    text: `Le programme est ouvert : 3 niveaux, 90 séances avec une leçon complète et 4 examens blancs. Il coûte ${site.price} € par mois, sans engagement : tu résilies quand tu veux.\n\nPour commencer :\n${url("/#offre")}\n\nTu reçois cet email parce que tu l'as demandé. Pour supprimer ton adresse :\n${links.page}`,
  });
}

export const sendLogin = (to: string, link: string) =>
  sendEmail({ to, subject: `Ton lien de connexion à ${site.name}`, text: `Ouvre ce lien pour te connecter. Il marche une seule fois, pendant 20 minutes :\n${link}\n\nSi tu n'as rien demandé, ignore cet email.` });

export const sendWelcome = (to: string, link: string, amount: string, accessUntil: Date) =>
  sendEmail({
    to, subject: `Bienvenue dans ${site.name}`,
    text: `Ton paiement de ${amount} est confirmé et ton abonnement a commencé. Il coûte ${amount} par mois, sans engagement. Prochain paiement : le ${frenchDate(accessUntil)}.\n\nPour commencer, ouvre ce lien (valable 24 heures, une seule fois) :\n${link}\n\nEnsuite, connecte-toi quand tu veux avec ton email ici :\n${url("/connexion")}\n\nPour résilier, quand tu veux :\n${url("/resiliation")}\n\nTu peux aussi changer d'avis pendant 14 jours et être remboursé :\n${url("/retractation")}\n\nConditions de vente :\n${url("/cgv")}`,
  });

export const reminderToken = (userId: string) => `${userId}.${sign("reminders-off", userId)}`;

export function sendReminder(to: string, userId: string) {
  const off = url(`/api/reminders?token=${reminderToken(userId)}`);
  return sendEmail({ to, unsubscribeUrl: off, subject: "Ta séance du jour t'attend", text: `Tu n'as pas encore fait ta séance aujourd'hui. Elle prend environ 20 minutes :\n${url("/programme")}\n\nPour ne plus recevoir ces rappels, décoche-les ici :\n${url("/compte")}` });
}

export const sendAccessEnding = (to: string, accessUntil: Date) =>
  sendEmail({ to, subject: `Ton accès à ${site.name} se termine bientôt`, text: `Ton accès se termine le ${frenchDate(accessUntil)}. Ton abonnement est résilié : rien ne sera plus débité.\n\nProfites-en pour finir tes séances :\n${url("/programme")}` });

export const sendCancelled = (to: string, accessUntil: Date | null) =>
  sendEmail({ to, subject: "Ton abonnement est résilié", text: `Ton abonnement à ${site.name} est résilié. Rien ne sera plus débité.\n\n${accessUntil ? `Tu gardes ton accès jusqu'au ${frenchDate(accessUntil)}. Tu as changé d'avis ? Tu peux reprendre ton abonnement avant cette date :\n${url("/resiliation")}` : "Ton accès au programme est fermé."}` });

export const sendPaymentFailed = (to: string, invoiceUrl: string) =>
  sendEmail({ to, subject: `Ton paiement pour ${site.name} n'est pas passé`, text: `Ta banque a refusé le paiement de ce mois. Ton accès est en pause jusqu'au paiement.\n\nPour payer, avec la même carte ou une autre :\n${invoiceUrl}\n\nTu préfères arrêter ? Résilie ici :\n${url("/resiliation")}` });

export const sendWithdrawal = (to: string, amount: string, at: Date) =>
  sendEmail({
    to, subject: "Ta rétractation est bien reçue",
    text: `On a reçu ta rétractation du programme ${site.name} le ${at.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}.\n\nTon paiement de ${amount} est remboursé sur le moyen de paiement utilisé. Selon ta banque, il peut mettre quelques jours à apparaître. Ton abonnement est arrêté et ton accès au programme est fermé.`,
  });
