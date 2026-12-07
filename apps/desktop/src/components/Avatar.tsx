import type { CSSProperties } from "react";

/** Deterministic two-stop gradient from a palette of deep, saturated hues. */
const HUES = [152, 172, 196, 224, 262, 288, 322, 350, 18, 42];

function hashString(value: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function initials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "?";
  const words = source.split(/[\s._-]+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ""}${words[words.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Account avatar — the uploaded IslamicLib photo when one exists, otherwise a
 * deterministic gradient monogram derived from the display name / email so
 * every user gets a distinct, proper avatar instead of a generic glyph.
 */
export function Avatar({
  url,
  name = "",
  email = "",
  size = 36,
  className = "",
}: {
  url?: string | null;
  name?: string;
  email?: string;
  size?: number;
  className?: string;
}) {
  const seed = (name.trim() || email.trim() || "islamiclib").toLowerCase();
  const hash = hashString(seed);
  const hue = HUES[hash % HUES.length];
  const hue2 = HUES[(hash >>> 7) % HUES.length];
  const style: CSSProperties = {
    width: size,
    height: size,
    fontSize: Math.max(9, Math.round(size * 0.38)),
    ...(url
      ? {}
      : {
          background: `linear-gradient(148deg, hsl(${hue} 42% 46%) 0%, hsl(${hue2} 48% 30%) 100%)`,
        }),
  };
  return (
    <span
      className={`avatar ${className}`}
      style={style}
      role="img"
      aria-label={name.trim() ? `${name.trim()}'s avatar` : `Avatar for ${email || "account"}`}
    >
      <span className="avatar-initials">{initials(name, email)}</span>
      {url && (
        <img
          src={url}
          alt=""
          draggable={false}
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
    </span>
  );
}
