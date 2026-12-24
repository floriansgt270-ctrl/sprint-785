import { connection } from "next/server";
import { CookieBanner } from "@/components/CookieBanner";
import { Landing } from "@/components/Landing";
import { salesOpen } from "@/lib/sales";

export default async function Home() {
  await connection();
  const { META_PIXEL_ID } = process.env;
  return (
    <>
      <Landing open={await salesOpen()} />
      <CookieBanner pixelId={META_PIXEL_ID || null} />
    </>
  );
}
