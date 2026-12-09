import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The FastAPI app serves the built files from ../static.
// In development, API and sample requests are proxied to a local backend.
const backend = process.env.VOCTO_BACKEND ?? process.env.AUDIOSHIELD_BACKEND ?? "http://127.0.0.1:7862";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "../static",
    emptyOutDir: true,
    // Keep every asset a real file: the CSP allows fonts and images from self only.
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
  server: {
    proxy: {
      "/api": backend,
      "/samples": backend,
    },
  },
});
