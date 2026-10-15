import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#163c31" }}>
        <svg width="180" height="180" viewBox="0 0 192 192">
          <rect width="192" height="192" rx="42" fill="#163c31" />
          <path d="M51 151V91L96 43l45 48v60" fill="none" stroke="#e9e2ce" strokeLinecap="round" strokeLinejoin="round" strokeWidth="7" />
          <path d="M68 151V98l28-30 28 30v53" fill="none" stroke="#9faf91" strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" />
          <path d="M69 116c9 0 9-10 18-10s9 22 18 22 9-12 18-12" fill="none" stroke="#d4e19a" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
