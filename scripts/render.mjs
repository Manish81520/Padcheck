import { readFileSync, writeFileSync } from "node:fs";
import { blueprint, staticHeaders } from "./host.mjs";
for (const [path, output] of [
  ["render.yaml", blueprint(false)],
  ["render.production.yaml", blueprint(true)],
  ["public/_headers", staticHeaders()],
]) {
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8") !== output)
      throw Error("Stale " + path + " — run npm run render:config");
  } else writeFileSync(path, output);
}
