import { connection } from "next/server";
import { CookieBanner } from "@/components/CookieBanner";
import { Landing } from "@/components/Landing";
import { getOffer } from "@/lib/offer";

export default async function Home() {
  await connection();
  const { LAUNCH_START, LAUNCH_END, META_PIXEL_ID } = process.env;
  return (
    <>
      <Landing offer={getOffer(new Date(), { LAUNCH_START, LAUNCH_END })} />
      <CookieBanner pixelId={META_PIXEL_ID || null} />
    </>
  );
}
