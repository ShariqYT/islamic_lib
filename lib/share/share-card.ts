/**
 * Renders a shareable image (1080×1350, the portrait size social apps prefer) in the browser with canvas,
 * so Arabic, Urdu and every other script are shaped by the browser's own text engine.
 */

export type ShareCardInput = {
  kicker: string;
  /** Text in its original script (a verse or a lyric line). */
  primary?: { text: string; script: "quran" | "arabic" | "urdu" | "latin" };
  /** A translation or transliteration shown under the original. */
  secondary?: string;
  /** Script of the secondary text, so Urdu translations get Nastaliq and right-to-left layout. */
  secondaryScript?: "latin" | "arabic" | "urdu";
  /** Where it is from, e.g. "Al-Baqarah 2:255" or "Dil Ki Dua · Hamza Qureshi". */
  reference: string;
  url: string;
  tone: "quran" | "nasheed";
  /** Recording cards use the dedicated title-led layout. */
  layout?: "recording";
  /** Optional cover, loaded with CORS so that image export remains safe. */
  artworkUrl?: string | null;
};

const WIDTH = 1080;
const HEIGHT = 1350;
const fontStacks = {
  quran: '"Amiri Quran", "Noto Naskh Arabic Variable", "Noto Naskh Arabic", serif',
  arabic: '"Noto Naskh Arabic Variable", "Noto Naskh Arabic", "Amiri Quran", serif',
  urdu: '"Noto Nastaliq Urdu Variable", "Noto Nastaliq Urdu", "Noto Naskh Arabic Variable", serif',
  latin: '"Inter Variable", "Inter", system-ui, sans-serif',
};

/** Greedy word wrap that respects the canvas's current font and direction. */
export function wrapText(measure: (text: string) => number, text: string, maxWidth: number, maxLines: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate) <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  const consumed = lines.join(" ").length;
  if (consumed < words.join(" ").length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

function fitLines(context: CanvasRenderingContext2D, text: string, family: string, weight: number, sizes: number[], maxWidth: number, maxHeight: number, lineHeight: number) {
  for (const size of sizes) {
    context.font = `${weight} ${size}px ${family}`;
    const lines = wrapText((value) => context.measureText(value).width, text, maxWidth, Math.max(1, Math.floor(maxHeight / (size * lineHeight))));
    const fits = lines.length * size * lineHeight <= maxHeight && !lines.at(-1)?.endsWith("…");
    if (fits || size === sizes.at(-1)) return { size, lines };
  }
  return { size: sizes.at(-1) ?? 32, lines: [text] };
}

async function ensureFonts(input: ShareCardInput) {
  if (typeof document === "undefined" || !document.fonts) return;
  const loads = [document.fonts.load(`700 40px ${fontStacks.latin}`, input.reference), document.fonts.load(`400 40px ${fontStacks.latin}`, input.secondary || "a")];
  if (input.primary) loads.push(document.fonts.load(`400 60px ${fontStacks[input.primary.script]}`, input.primary.text));
  if (input.secondary && input.secondaryScript) loads.push(document.fonts.load(`500 40px ${fontStacks[input.secondaryScript]}`, input.secondary));
  await Promise.allSettled(loads);
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  await ensureFonts(input);
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Images can't be created in this browser.");
  if (input.layout === "recording") {
    const artwork = await loadArtwork(input.artworkUrl);
    drawRecordingCard(context, input, artwork);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The image could not be created.")), "image/png"));
  }
  const accent = input.tone === "quran" ? "#e2bf74" : "#9fd8cf";

  // Background: deep indigo with soft light, matching the site's night palette.
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#121731");
  background.addColorStop(1, "#262f63");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = context.createRadialGradient(WIDTH * 0.85, HEIGHT * 0.1, 0, WIDTH * 0.85, HEIGHT * 0.1, WIDTH * 0.8);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(1, `${accent}00`);
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const lowGlow = context.createRadialGradient(WIDTH * 0.1, HEIGHT * 0.95, 0, WIDTH * 0.1, HEIGHT * 0.95, WIDTH * 0.7);
  lowGlow.addColorStop(0, "rgba(124, 140, 224, 0.35)");
  lowGlow.addColorStop(1, "rgba(124, 140, 224, 0)");
  context.fillStyle = lowGlow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Frame and arch, echoing the brand mark.
  context.strokeStyle = `${accent}66`;
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(48, 48, WIDTH - 96, HEIGHT - 96, 48);
  context.stroke();
  context.strokeStyle = `${accent}22`;
  context.lineWidth = 3;
  context.beginPath();
  context.arc(WIDTH / 2, 470, 360, Math.PI, 0);
  context.lineTo(WIDTH / 2 + 360, 1100);
  context.moveTo(WIDTH / 2 - 360, 470);
  context.lineTo(WIDTH / 2 - 360, 1100);
  context.stroke();

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.direction = "ltr";
  context.fillStyle = accent;
  context.font = `800 26px ${fontStacks.latin}`;
  const spaced = context as CanvasRenderingContext2D & { letterSpacing?: string };
  spaced.letterSpacing = "6px";
  context.fillText(input.kicker.toUpperCase(), WIDTH / 2, 170);
  spaced.letterSpacing = "0px";

  // Short verses sit in the visual centre instead of leaving a large empty lower half.
  const shortPassage = (input.primary?.text.length ?? 0) < 100 && (input.secondary?.length ?? 0) < 180;
  let y = shortPassage ? 400 : 260;
  const contentWidth = WIDTH - 220;
  if (input.primary) {
    const rtl = input.primary.script !== "latin";
    context.direction = rtl ? "rtl" : "ltr";
    const lineHeight = input.primary.script === "urdu" ? 2.05 : input.primary.script === "latin" ? 1.25 : 1.85;
    const { size, lines } = fitLines(context, input.primary.text, fontStacks[input.primary.script], input.primary.script === "latin" ? 750 : 400, [76, 68, 60, 54, 48, 42, 38], contentWidth, input.secondary ? 470 : 640, lineHeight);
    context.fillStyle = "#ffffff";
    for (const line of lines) {
      y += size * lineHeight;
      context.fillText(line, WIDTH / 2, y - size * (lineHeight - 1) / 2);
    }
    context.direction = "ltr";
    y += 40;
  }
  if (input.secondary) {
    const script = input.secondaryScript ?? "latin";
    const rtl = script !== "latin";
    const lineHeight = script === "urdu" ? 2 : 1.45;
    context.direction = rtl ? "rtl" : "ltr";
    const { size, lines } = fitLines(context, rtl ? input.secondary : `“${input.secondary}”`, `${fontStacks[script]}, ${fontStacks.latin}`, 500, input.primary ? [40, 36, 32, 29, 26] : [60, 54, 48, 42, 38, 34], contentWidth, Math.max(160, 1060 - y), lineHeight);
    context.fillStyle = "rgba(255, 255, 255, 0.86)";
    for (const line of lines) {
      y += size * lineHeight;
      context.fillText(line, WIDTH / 2, y);
    }
    context.direction = "ltr";
  }

  // Reference with a short accent rule.
  context.fillStyle = accent;
  context.fillRect(WIDTH / 2 - 40, 1110, 80, 4);
  context.font = `700 34px ${fontStacks.latin}`;
  context.fillStyle = "#ffffff";
  const reference = wrapText((value) => context.measureText(value).width, input.reference, contentWidth, 1)[0] ?? input.reference;
  context.fillText(reference, WIDTH / 2, 1170);

  // Brand footer.
  context.font = `800 30px ${fontStacks.latin}`;
  context.fillStyle = "#ffffff";
  const brand = "Islamic";
  const brandWidth = context.measureText(brand).width;
  context.font = `400 30px ${fontStacks.latin}`;
  const libraryWidth = context.measureText("Lib").width;
  const startX = WIDTH / 2 - (brandWidth + libraryWidth) / 2;
  context.textAlign = "left";
  context.font = `800 30px ${fontStacks.latin}`;
  context.fillText(brand, startX, 1250);
  context.font = `400 30px ${fontStacks.latin}`;
  context.fillStyle = "#e2bc63";
  context.fillText("Lib", startX + brandWidth, 1250);
  context.textAlign = "center";
  context.font = `500 20px ${fontStacks.latin}`;
  context.fillStyle = "rgba(255, 255, 255, 0.55)";
  context.fillText(input.url.replace(/^https?:\/\//, ""), WIDTH / 2, 1286);

  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The image could not be created.")), "image/png"));
}

/** CORS failures and unavailable covers must never prevent sharing. */
function loadArtwork(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    let finished = false;
    const finish = (result: HTMLImageElement | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(result);
    };
    const timeout = setTimeout(() => finish(null), 8000);
    image.onload = () => finish(image.naturalWidth && image.naturalHeight ? image : null);
    image.onerror = () => finish(null);
    image.src = src;
  });
}

/** Title-led recording card. The full URL belongs in the share payload, not on the image. */
function drawRecordingCard(context: CanvasRenderingContext2D, input: ShareCardInput, artwork: HTMLImageElement | null) {
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#192039");
  background.addColorStop(0.62, "#111727");
  background.addColorStop(1, "#1b2440");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = context.createRadialGradient(810, 0, 0, 810, 0, 750);
  glow.addColorStop(0, "rgba(113, 130, 171, 0.42)");
  glow.addColorStop(1, "rgba(113, 130, 171, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.strokeStyle = "rgba(206, 216, 255, 0.16)";
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(43, 54, WIDTH - 86, HEIGHT - 108, 28);
  context.stroke();

  context.textBaseline = "alphabetic";
  context.direction = "ltr";
  context.textAlign = "left";
  context.fillStyle = "#f6f7ff";
  context.font = `800 42px ${fontStacks.latin}`;
  context.fillText("Islamic", 96, 145);
  const brandWidth = context.measureText("Islamic").width;
  context.fillStyle = "#c6d3ff";
  context.font = `500 42px ${fontStacks.latin}`;
  context.fillText("Lib", 96 + brandWidth, 145);
  context.textAlign = "right";
  context.fillStyle = "#bbc5dd";
  context.font = `700 23px ${fontStacks.latin}`;
  context.fillText("RECORDING", WIDTH - 96, 145);

  if (artwork) {
    const size = 250;
    const x = (WIDTH - size) / 2;
    const y = 225;
    const scale = Math.max(size / artwork.naturalWidth, size / artwork.naturalHeight);
    const width = artwork.naturalWidth * scale;
    const height = artwork.naturalHeight * scale;
    context.save();
    context.shadowColor = "rgba(0, 0, 0, 0.45)";
    context.shadowBlur = 35;
    context.fillStyle = "#192039";
    context.beginPath();
    context.roundRect(x, y, size, size, 28);
    context.fill();
    context.shadowColor = "transparent";
    context.clip();
    context.drawImage(artwork, x + (size - width) / 2, y + (size - height) / 2, width, height);
    context.restore();
  }
  context.fillStyle = "#aab8ef";
  context.fillRect(WIDTH / 2 - 35, artwork ? 515 : 365, 70, 6);
  context.textAlign = "center";
  const primary = input.primary;
  if (primary) {
    context.direction = primary.script === "latin" ? "ltr" : "rtl";
    const height = primary.script === "urdu" ? 1.9 : primary.script === "arabic" ? 1.65 : 1.28;
    const { size, lines } = fitLines(context, primary.text, fontStacks[primary.script], primary.script === "latin" ? 700 : 400, [76, 68, 60, 54, 48, 42, 36], 850, artwork ? 300 : 420, height);
    context.fillStyle = "#f8f9ff";
    const total = lines.length * size * height;
    let y = (artwork ? 710 : 660) - total / 2 + size;
    for (const line of lines) {
      context.fillText(line, WIDTH / 2, y, 850);
      y += size * height;
    }
  }
  if (input.secondary) {
    const script = input.secondaryScript ?? "latin";
    context.direction = script === "latin" ? "ltr" : "rtl";
    const { size, lines } = fitLines(context, input.secondary, fontStacks[script], 500, [38, 34, 30, 26], 780, 120, script === "urdu" ? 1.9 : 1.45);
    context.fillStyle = "#c8d0e1";
    let y = 920;
    for (const line of lines) {
      context.fillText(line, WIDTH / 2, y, 780);
      y += size * (script === "urdu" ? 1.9 : 1.45);
    }
  }
  context.direction = "ltr";
  context.fillStyle = "rgba(192, 204, 245, 0.2)";
  context.fillRect(96, 1095, WIDTH - 192, 2);
  context.textAlign = "left";
  context.fillStyle = "#f6f7ff";
  context.font = `700 30px ${fontStacks.latin}`;
  const reference = wrapText((value) => context.measureText(value).width, input.reference, 820, 2);
  reference.forEach((line, index) => context.fillText(line, 96, 1150 + index * 42, 820));
  context.font = `500 25px ${fontStacks.latin}`;
  context.fillStyle = "#adb8d0";
  context.fillText("Listen on IslamicLib", 96, 1250);
}
