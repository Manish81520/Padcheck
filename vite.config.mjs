import { defineConfig } from "vite";
import { site } from "./scripts/site.mjs";

export default defineConfig({
  appType: "mpa",
  plugins: [site()],
  build: { license: { fileName: "THIRD-PARTY-NOTICES.md" } },
});
