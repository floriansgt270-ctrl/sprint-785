"use client";
import { useEffect } from "react";
import { pageHref } from "@/lib/api";
import { denyConsent, grantConsent, resetConsent, useConsent } from "@/lib/consent";
import { clearPixelCookies, loadPixel, track } from "@/lib/tracking";

let visitCounted = false;

export function CookieBanner({ pixelId }: { pixelId: string | null }) {
  const { status } = useConsent();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "granted" && pixelId) loadPixel(pixelId);
    if (!visitCounted) {
      visitCounted = true;
      track("PageView");
    }
  }, [status, pixelId]);

  function accept() {
    grantConsent();
    if (pixelId) loadPixel(pixelId);
    track("PageView", true);
  }

  if (status !== "unset") return null;
  return (
    <>
      <div className="h-52 sm:h-32" aria-hidden="true" />
      <section aria-label="Cookies" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface px-4 py-3 shadow-[0_-8px_24px_#12213a1f]">
        <div className="in flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] leading-snug">
            Avec ton accord, on mesure quelles pubs marchent, avec Meta. <a className="underline" href={pageHref("cookies")}>En savoir plus</a>
          </p>
          <div className="grid flex-none grid-cols-2 gap-3">
            <button className="btn quiet" onClick={denyConsent}>Refuser</button>
            <button className="btn quiet" onClick={accept}>Accepter</button>
          </div>
        </div>
      </section>
    </>
  );
}

export function CookieSettings() {
  const { status } = useConsent();
  function reopen() {
    clearPixelCookies();
    try { sessionStorage.removeItem("utm"); } catch {}
    resetConsent();
    // A loaded Pixel can only be removed by a fresh page.
    if (status === "granted") location.reload();
  }
  return <button className="underline" onClick={reopen}>Gérer les cookies</button>;
}
