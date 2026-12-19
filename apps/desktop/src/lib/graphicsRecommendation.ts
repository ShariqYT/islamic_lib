import type { PowerMode } from "../types";

/** Renderer names are only hints: WebView may hide them or select an integrated
 * adapter on hybrid systems. Unknown renderers deliberately stay balanced. */
export function recommendGraphicsProfile(renderer: string | null): PowerMode {
  if (!renderer) return "balanced";
  const name = renderer.toLowerCase();
  if (/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|warp\b/.test(name)) return "power-saver";
  if (/nvidia|geforce|quadro|radeon\s+(?:rx\s*\d|pro\s+w\d)|intel\s+arc\s+a[357]\d{2}/.test(name)) return "performance";
  return "balanced";
}

let cached: PowerMode | undefined;
export function detectGraphicsProfile(): PowerMode {
  if (cached) return cached;
  if (typeof document === "undefined") return "balanced";
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });
    if (!gl) return (cached = "balanced");
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) || "") : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return (cached = recommendGraphicsProfile(renderer));
  } catch {
    return (cached = "balanced");
  }
}
