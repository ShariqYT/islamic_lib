// The desktop app uses the @tailwindcss/vite plugin directly (Tailwind v4),
// which handles CSS without PostCSS. This empty config shadows the repo-root
// postcss.config.mjs (used by the Next.js website) so Vite doesn't try to load
// @tailwindcss/postcss, which isn't installed in this npm workspace.
export default {
  plugins: {},
};
