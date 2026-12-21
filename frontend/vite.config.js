import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import { SITE_URL } from "./seo.config.mjs";

const devApiTarget = process.env.VITE_DEV_API_TARGET || "http://127.0.0.1:8787";

function siteUrlPlugin() {
  return {
    name: "freevault-site-url",
    transformIndexHtml(html) {
      return html.replaceAll("__SITE_URL__", SITE_URL);
    },
  };
}

export default defineConfig({
  plugins: [react(), siteUrlPlugin()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: devApiTarget,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.js",
    css: true,
  },
});
