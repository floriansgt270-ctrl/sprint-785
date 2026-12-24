import type { Metadata } from "next";
import { LegalPage, legalPages } from "@/components/Legal";

export const metadata: Metadata = { title: legalPages["cookies"].title };

export default function Page() {
  return <LegalPage slug="cookies" />;
}
