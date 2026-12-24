import type { Instrumentation } from "next";

let lastAlert = 0;

/** Every server error goes to the logs; at most one email per hour goes to the owner. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const message = error instanceof Error ? error.message : String(error);
  // The path without its query: links can carry secret tokens.
  const path = request.path.split("?")[0];
  console.error(JSON.stringify({ level: "error", path, route: context.routePath, message }));
  const { ALERT_EMAIL, NEXT_RUNTIME } = process.env;
  if (NEXT_RUNTIME === "nodejs" && ALERT_EMAIL && Date.now() - lastAlert > 3600_000) {
    lastAlert = Date.now();
    const { sendEmail } = await import("./lib/email");
    await sendEmail({ to: ALERT_EMAIL, subject: "Erreur sur le site", text: `${path}\n${message}\n\nLe détail est dans les journaux du serveur.` }).catch(() => false);
  }
};
