/// <reference types="vitest/config" />
/**
 * [INPUT]: depends on vite, @vitejs/plugin-react; reads VITE_BASE from the build environment
 * [OUTPUT]: provides the Vite build config for the PULSE web app
 * [POS]: build root of web/. GitHub Pages serves the app under /restack/, local dev under /.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  base: process.env.VITE_BASE ?? "/",
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { port: 5173, strictPort: true },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
