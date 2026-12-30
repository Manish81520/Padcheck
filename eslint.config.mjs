import js from "@eslint/js";
import ts from "typescript-eslint";
import globals from "globals";
export default [
  { ignores: ["dist/**", "tests/shots/**"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
  {
    files: ["tests/e2e/*.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
