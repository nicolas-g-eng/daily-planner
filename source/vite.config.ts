import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const icon = (size: number, file: string, purpose = "any") => ({ src: file, sizes: `${size}x${size}`, type: "image/png", purpose });

export default defineConfig(({ command }) => ({
  base: "./",
  build: { outDir: "../docs", emptyOutDir: true, chunkSizeWarningLimit: 900 },
  plugins: [
    react(),
    // em desenvolvimento a política de segurança atrapalha a recarga automática
    { name: "csp-dev", transformIndexHtml: (h) => (command === "serve" ? h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "") : h) },
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      workbox: { globPatterns: ["**/*.{js,mjs,css,html,svg,png}", "**/geist-latin*.woff2", "**/*latin-ext-*.woff2"], cleanupOutdatedCaches: true, skipWaiting: true, clientsClaim: true },
      manifest: {
        id: "/daily-planner/",
        name: "Daily Planner",
        short_name: "Planner",
        description: "Planos, metas, mapas e finanças num só lugar.",
        lang: "pt-BR",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "any",
        background_color: "#050706",
        theme_color: "#050706",
        categories: ["productivity", "finance"],
        icons: [icon(192, "icon-192.png"), icon(512, "icon-512.png"), icon(512, "maskable-512.png", "maskable")],
        shortcuts: [
          { name: "Novo lançamento ou tarefa", url: "./#/?novo=1", icons: [icon(192, "icon-192.png")] },
          { name: "Planos", url: "./#/planos", icons: [icon(192, "icon-192.png")] },
          { name: "Finanças", url: "./#/financas", icons: [icon(192, "icon-192.png")] },
          { name: "Mapas", url: "./#/mapas", icons: [icon(192, "icon-192.png")] },
        ],
      },
    }),
  ],
}));
