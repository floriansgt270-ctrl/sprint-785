"use client";
import { useEffect } from "react";
import { trackPurchase } from "@/lib/tracking";

export function PurchaseTracker({ orderId, amount, pixelId }: { orderId: string; amount: number; pixelId: string | null }) {
  useEffect(() => trackPurchase(orderId, amount, pixelId), [orderId, amount, pixelId]);
  return null;
}
