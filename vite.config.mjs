import { defineConfig } from "vite";
import { site } from "./scripts/site.mjs";

export default defineConfig({
  appType: "mpa",
  plugins: [site()],
  build: {
    license: { fileName: "THIRD-PARTY-NOTICES.md" },
    rollupOptions: {
      input: ["index.html", "reading.css"],
      output: {
        // The static guides link this stylesheet directly, without JavaScript.
        assetFileNames: ({ names }) =>
          names.includes("reading.css")
            ? "reading.css"
            : "assets/[name]-[hash][extname]",
      },
    },
  },
});
