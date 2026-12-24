import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = "Mini-test gratuit : 15 questions pour estimer ton Reading au TOEIC";
export const size = { width: 1200, height: 630 };
export default function Image() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#12213a", color: "#fff" }}>
      <div style={{ fontSize: 44 }}>{site.name}</div>
      <div style={{ display: "flex", fontSize: 84, lineHeight: 1.1 }}>Tu aurais combien en Reading au TOEIC aujourd&apos;hui ?</div>
      <div style={{ display: "flex", fontSize: 36, color: "#8ab6ff" }}>Mini-test gratuit, 15 questions, 5 minutes</div>
    </div>,
    size,
  );
}
