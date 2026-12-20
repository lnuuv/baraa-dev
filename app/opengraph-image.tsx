import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = "Albaraa Ammar — websites for businesses in Jordan";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// A still of the idea: a dark hillside with a few lit windows and the name on top.
export default function Image() {
  const windows = [
    [140, 420], [200, 380], [330, 440], [420, 360], [560, 410], [700, 380], [820, 430], [940, 370], [1040, 420], [250, 470], [610, 470], [900, 480],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#05050f", position: "relative", color: "#f6ecd6", fontFamily: "sans-serif" }}>
        {windows.map(([x, y], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: 14, height: 20, borderRadius: 3, background: i % 4 === 0 ? "#8fd8ff" : "#ffb545", opacity: 0.9 }} />
        ))}
        <div style={{ position: "absolute", left: 72, top: 72, display: "flex", fontSize: 26, letterSpacing: 6, opacity: 0.7 }}>AMMAN · JORDAN</div>
        <div style={{ position: "absolute", left: 72, bottom: 80, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 120, fontWeight: 700, lineHeight: 1 }}>{site.name}</div>
          <div style={{ display: "flex", fontSize: 36, marginTop: 20, opacity: 0.8 }}>Websites that switch the lights on for a business</div>
        </div>
      </div>
    ),
    size
  );
}
