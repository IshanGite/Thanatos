import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// base defaults to "./" (works from any folder or sub-path). GitHub Pages sets VITE_BASE=/<repo>/ (see .github/workflows/pages.yml).
export default defineConfig({
  base: process.env.VITE_BASE || "./",
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  plugins: [react(), tailwindcss()],
  // the live Python stack (packages/stack/server.py), when it is running
  server: { proxy: { "/api": "http://127.0.0.1:8008", "/ws": { target: "ws://127.0.0.1:8008", ws: true } } },
  preview: { proxy: { "/api": "http://127.0.0.1:8008", "/ws": { target: "ws://127.0.0.1:8008", ws: true } } },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { main: path.resolve(import.meta.dirname, "index.html"), demo: path.resolve(import.meta.dirname, "demo.html") },
      output: {
        manualChunks(id) {
          if (/node_modules[\\/](three|@react-three|postprocessing|three-stdlib|troika|maath|meshline|camera-controls|stats-gl|@monogrid|detect-gpu|its-fine|zustand|suspend-react|react-use-measure|use-sync-external-store|hls\.js|bidi-js|webgl-sdf-generator|potpack|tunnel-rat|utility-types)/.test(id)) return "three";
        },
      },
    },
  },
});
