import path from "path";
import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so tests do not load the federation plugin.
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
