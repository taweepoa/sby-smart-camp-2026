import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cloudflare({
      viteEnvironment: { name: "worker" },
    }),
  ],
  environments: {
    client: {
      build: {
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes("node_modules")) return;
              if (id.includes("react-dom") || id.includes("/react/")) return "vendor-react";
              if (id.includes("recharts") || id.includes("d3-")) return "vendor-charts";
              if (id.includes("xlsx")) return "vendor-xlsx";
              if (id.includes("jspdf") || id.includes("html2canvas")) return "vendor-pdf";
              if (id.includes("lucide-react")) return "vendor-icons";
            },
          },
        },
      },
    },
    worker: {
      build: {
        sourcemap: true,
        rollupOptions: {
          output: {
            inlineDynamicImports: true,
          },
        },
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 2000,
  },
});
