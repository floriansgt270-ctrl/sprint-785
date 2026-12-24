import "server-only";
import { Resend } from "resend";
import { site } from "@/config/site";

/** Sends the confirmation. Does nothing until RESEND_API_KEY and EMAIL_FROM are set. */
export async function sendLeadConfirmation(to: string, token: string) {
  const { RESEND_API_KEY, EMAIL_FROM, SITE_URL } = process.env;
  if (!RESEND_API_KEY || !EMAIL_FROM || !SITE_URL) return;
  const { error } = await new Resend(RESEND_API_KEY).emails.send({
    from: EMAIL_FROM,
    to,
    subject: `${site.name} : on te prévient à l'ouverture`,
    text: `C'est noté. Tu recevras un email à l'ouverture du programme ${site.name}.\n\nSi tu n'as rien demandé ou si tu changes d'avis, supprime ton adresse ici :\n${SITE_URL}/unsubscribe?token=${token}`,
    headers: {
      "List-Unsubscribe": `<${SITE_URL}/api/unsubscribe?token=${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
  if (error) console.error("Confirmation email failed:", error.name);
}
