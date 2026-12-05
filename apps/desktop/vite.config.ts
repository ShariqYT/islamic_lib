import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: { host: "0.0.0.0", port: 1420, strictPort: true, allowedHosts: true },
  preview: { host: "0.0.0.0", allowedHosts: true },
  clearScreen: false,
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target:
      process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari13",
    minify: !process.env.TAURI_ENV_DEBUG ? "oxc" : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    rollupOptions: {
      output: {
        // Split large vendor libraries into their own chunks so the main
        // bundle stays small (avoids the >500 kB single-chunk warning).
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("react-router-dom") ||
              id.includes("/react-dom/") ||
              /node_modules\/(react\/|react$)/.test(id)
            ) {
              return "react";
            }
            if (id.includes("framer-motion")) return "motion";
            if (id.includes("@radix-ui")) return "radix";
          }
          return undefined;
        },
      },
    },
  },
});
