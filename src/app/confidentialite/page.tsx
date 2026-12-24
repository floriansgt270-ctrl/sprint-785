import type { Metadata } from "next";
import { LegalPage, legalPages } from "@/components/Legal";

export const metadata: Metadata = { title: legalPages["confidentialite"].title };

export default function Page() {
  return <LegalPage slug="confidentialite" />;
}
