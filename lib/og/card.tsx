import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * Link-preview images (WhatsApp, X, Facebook, iMessage…). The renderer supports Latin script only, so
 * text in other scripts is swapped for its transliteration or left out — the full text is on the page and
 * in the downloadable share cards drawn in the browser.
 */
export const ogSize = { width: 1200, height: 630 };

const fontFiles = [
  { file: "inter-latin-400-normal.woff", weight: 400 as const },
  { file: "inter-latin-700-normal.woff", weight: 700 as const },
  { file: "inter-latin-800-normal.woff", weight: 800 as const },
  { file: "inter-latin-ext-400-normal.woff", weight: 400 as const },
  { file: "inter-latin-ext-700-normal.woff", weight: 700 as const },
];

let fontsPromise: Promise<Array<{ name: string; data: Buffer; weight: 400 | 700 | 800; style: "normal" }>> | null = null;
function loadFonts() {
  fontsPromise ??= Promise.all(fontFiles.map(async ({ file, weight }) => ({
    name: "Inter",
    data: await readFile(join(process.cwd(), "assets", "og", file)),
    weight,
    style: "normal" as const,
  })));
  return fontsPromise;
}

const unsupported = /[^\u0000-\u024F\u0250-\u02FF\u0300-\u036F\u1E00-\u1EFF\u2000-\u206F\u20A0-\u20CF\u2100-\u214F\u2190-\u21FF]/u;

/** The text if the preview renderer can draw it, otherwise null. */
export function previewText(value?: string | null) {
  const text = value?.replace(/\s+/g, " ").trim();
  return text && !unsupported.test(text) ? text : null;
}

export function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Dynamic Open Graph cards are rendered on demand by `next/og` (Satori + resvg
 * WASM). On a Vercel Hobby plan every uncached render is Fluid Active CPU and
 * each new URL is another cache write, so the card is cached aggressively at
 * the edge and revalidated in the background instead of re-rendering per view.
 * The artwork URL is part of the route's params, so a changed cover produces a
 * new cache key.
 */
export const OG_CACHE_CONTROL = "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800";

export async function ogCard(input: {
  kicker: string;
  title: string;
  subtitle?: string | null;
  quote?: string | null;
  footer?: string | null;
  accent?: "gold" | "mint" | "indigo";
  artwork?: string | null;
  cacheControl?: string;
}) {
  const accent = input.accent === "gold" ? "#e2bf74" : input.accent === "mint" ? "#9fd8cf" : "#aab8ef";
  const fonts = await loadFonts();
  const titleSize = input.title.length > 46 ? 54 : input.title.length > 28 ? 64 : 76;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "linear-gradient(135deg, #121731 0%, #262f63 100%)", fontFamily: "Inter", color: "#ffffff" }}>
        <div style={{ position: "absolute", top: -220, right: -160, width: 720, height: 720, borderRadius: 720, background: `radial-gradient(circle, ${accent}55 0%, ${accent}00 65%)`, display: "flex" }} />
        <div style={{ position: "absolute", bottom: -260, left: -200, width: 640, height: 640, borderRadius: 640, background: "radial-gradient(circle, rgba(124,140,224,0.35) 0%, rgba(124,140,224,0) 65%)", display: "flex" }} />
        <div style={{ position: "absolute", inset: 28, border: `2px solid ${accent}55`, borderRadius: 40, display: "flex" }} />
        <div style={{ display: "flex", flex: 1, padding: "72px 80px", gap: 56, alignItems: "center" }}>
          {input.artwork ? (
            // eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> elements.
            <img src={input.artwork} width={340} height={340} alt="" style={{ borderRadius: 36, objectFit: "cover", boxShadow: "0 30px 60px rgba(0,0,0,0.35)" }} />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 18 }}>
            <div style={{ display: "flex", color: accent, fontSize: 24, fontWeight: 800, letterSpacing: 5, textTransform: "uppercase" }}>{input.kicker}</div>
            <div style={{ display: "flex", fontSize: titleSize, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{clip(input.title, 70)}</div>
            {input.subtitle ? <div style={{ display: "flex", fontSize: 30, fontWeight: 400, color: "rgba(255,255,255,0.78)" }}>{clip(input.subtitle, 80)}</div> : null}
            {input.quote ? <div style={{ display: "flex", marginTop: 8, fontSize: input.quote.length > 160 ? 28 : 34, lineHeight: 1.4, fontWeight: 400, color: "rgba(255,255,255,0.9)" }}>{`“${clip(input.quote, 230)}”`}</div> : null}
          </div>
        </div>
        <div style={{ position: "absolute", left: 80, right: 80, bottom: 58, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 13, background: "linear-gradient(135deg, #232D73, #0B1030)", border: "1px solid rgba(226,188,99,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 22, height: 26, borderRadius: "11px 11px 2px 2px", border: "3px solid #E2BC63", borderBottom: "0", display: "flex" }} />
            </div>
            <div style={{ display: "flex", fontSize: 28 }}><span style={{ fontWeight: 800 }}>Islamic</span><span style={{ fontWeight: 400, color: "#E2BC63" }}>Lib</span></div>
          </div>
          {input.footer ? <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.65)", fontWeight: 700 }}>{input.footer}</div> : null}
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts,
      headers: { "Cache-Control": input.cacheControl ?? OG_CACHE_CONTROL },
    },
  );
}
