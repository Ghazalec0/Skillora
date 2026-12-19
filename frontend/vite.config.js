import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// In real mode, requests to /api go to the backend (avoids CORS and cookie problems in development)
export default defineConfig({ plugins: [react()],
  // For the single-file preview, images are embedded in the page (VITE_INLINE_ASSETS=true)
  build: { assetsInlineLimit: process.env.VITE_INLINE_ASSETS === "true" ? 100000000 : 4096 }, server: { proxy: { "/api": process.env.VITE_BACKEND_URL || "http://localhost:5000" } } });
