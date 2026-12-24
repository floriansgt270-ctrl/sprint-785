import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "@fontsource-variable/figtree/wght.css";
import { site } from "@/config/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: { default: `${site.name} : mini-test gratuit et préparation au TOEIC`, template: `%s | ${site.name}` },
  // Not in search results before the opening: the legal pages still have gaps to fill.
  ...(process.env.SALES_OPEN !== "true" && { robots: { index: false } }),
  description: "15 questions, 5 minutes : estime ton niveau en Reading au TOEIC, trouve tes points faibles et reçois ton plan de révision sur 30 jours.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // The security policy uses a nonce per request, so no page can be prerendered.
  await connection();
  return <html lang="fr"><body>{children}</body></html>;
}
