import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: "src/client",
  build: {
    outDir: "../../dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, "/");
          if (
            normalized.includes("/node_modules/react/") ||
            normalized.includes("/node_modules/react-dom/") ||
            normalized.includes("/node_modules/scheduler/")
          ) {
            return "vendor-react";
          }
          if (normalized.includes("/node_modules/dompurify/")) return "vendor-security";
          if (normalized.includes("/node_modules/recharts/") || normalized.includes("/node_modules/d3-") || normalized.includes("/node_modules/victory-vendor/")) {
            return "vendor-charts";
          }
          if (normalized.includes("/node_modules/leaflet/")) return "vendor-map";
          if (
            normalized.includes("/node_modules/react-hook-form/") ||
            normalized.includes("/node_modules/@hookform/") ||
            normalized.includes("/node_modules/zod/")
          ) {
            return "vendor-forms";
          }
          if (normalized.includes("/node_modules/lucide-react/")) return "vendor-icons";
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
    },
  },
});
