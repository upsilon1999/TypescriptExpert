import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 350,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replaceAll("\\", "/");
          if (
            normalized.includes("node_modules/react/") ||
            normalized.includes("node_modules/react-dom/") ||
            normalized.includes("node_modules/react-router/")
          ) {
            return "react-vendor";
          }
          if (
            normalized.includes("node_modules/@tanstack/react-query/") ||
            normalized.includes("node_modules/react-hook-form/") ||
            normalized.includes("node_modules/@hookform/resolvers/") ||
            normalized.includes("node_modules/zod/")
          ) {
            return "data-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
