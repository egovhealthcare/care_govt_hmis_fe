import { defineConfig } from "vite";
import federation from "@originjs/vite-plugin-federation";
import path from "path";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";

import { scopeTailwindOutput } from "./scripts/postcss-scope-plugin";

const SRC_DIR = path.resolve(__dirname, "src");
const I18NEXT_SHIM = path.resolve(__dirname, "src/lib/shims/i18next.ts");

export default defineConfig(({ command }) => ({
  plugins: [
    {
      // The plug's own `import { t } from "i18next"` must use the host's
      // translations (see the shim). Dependencies keep the real package.
      name: "host-i18next",
      enforce: "pre",
      resolveId(source, importer) {
        if (
          source === "i18next" &&
          importer?.startsWith(SRC_DIR) &&
          importer !== I18NEXT_SHIM
        ) {
          return I18NEXT_SHIM;
        }
      },
    },
    federation({
      name: "care_govt_hmis_fe", // must equal the plugin slug
      filename: "remoteEntry.js",
      exposes: {
        "./manifest": "./src/manifest.tsx",
      },
      // Every CARE singleton this plug imports. A missing entry bundles a
      // second copy and breaks React hooks at run time.
      shared: [
        "react",
        "react-dom",
        "react-i18next",
        "@tanstack/react-query",
        "@tanstack/react-router",
        "sonner",
        "decimal.js",
      ],
    }),
    tailwindcss(),
    react(),
    ...(command === "build" ? [scopeTailwindOutput(".care-govt-hmis-fe")] : []),
  ],
  build: {
    target: "esnext",
    minify: true,
    cssCodeSplit: false,
    // Preload hints resolve against CARE's origin, where these chunks do not
    // exist. The chunks import each other relative to remoteEntry.js.
    modulePreload: false,
    rollupOptions: {
      output: {
        format: "esm",
      },
      input: {
        main: "./src/index.ts",
      },
    },
  },
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // base-ui imports these CommonJS shims, whose `require("react")` would
      // bundle a second React. Use ESM versions that import the shared React.
      {
        find: /^use-sync-external-store\/(shim\/)?with-selector(\.js)?$/,
        replacement: path.resolve(
          __dirname,
          "./src/lib/shims/useSyncExternalStoreWithSelector.ts",
        ),
      },
      {
        find: /^use-sync-external-store\/shim(\/index\.js)?$/,
        replacement: path.resolve(
          __dirname,
          "./src/lib/shims/useSyncExternalStore.ts",
        ),
      },
    ],
  },
  preview: {
    port: Number(process.env.PORT) || 4173,
    strictPort: !!process.env.PORT,
    allowedHosts: true,
    host: "0.0.0.0",
    cors: { origin: "*" },
  },
  server: {
    host: "0.0.0.0",
    port: Number(process.env.PORT) || 4173,
    strictPort: !!process.env.PORT,
    cors: { origin: "*" },
  },
}));
