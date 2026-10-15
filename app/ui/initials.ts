/** Two-letter initials for avatars, derived from a display name or email address. */
export function initialsFor(name?: string | null, email?: string | null) {
  const source = (name || email || "?").trim();
  const words = source.split(/[\s@._-]+/u).filter(Boolean);
  return ((words[0]?.[0] ?? "?") + (words.length > 1 ? words[1][0] : "")).toUpperCase();
}

const avatarTones = ["", "mint", "slate", "amber", "rose"] as const;

/** Stable avatar colour for a name, so the same person keeps the same tone on every screen. */
export function avatarToneFor(name?: string | null) {
  let hash = 0;
  for (const character of name ?? "") hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return avatarTones[hash % avatarTones.length] || undefined;
}
