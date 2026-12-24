"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Asks the server again until the page no longer contains this component. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
