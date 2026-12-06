import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-playwright/**",
    ".next-local/**",
    ".next-platform/**",
    ".next-lab/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Design reference scripts kept with the design records, not app code.
    "docs/design/**/generator/**",
    ".test-build/**",
    "test-results/**",
    "playwright-report/**",
    "tests/fixtures/ticker-traffic/.next/**",
    "tests/fixtures/ticker-traffic/next-env.d.ts",
  ]),
]);

export default eslintConfig;
