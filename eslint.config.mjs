import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // A page of Playwright's own test can hold a part twice while it streams in.
    files: ["e2e/*.spec.ts"],
    rules: {
      "no-restricted-imports": ["error", { paths: [{ name: "@playwright/test", importNames: ["test"], message: "Import it from './fixtures/test': its pages have come whole when goto ends." }] }],
    },
  },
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
    ".test-build/**",
    "test-results/**",
    "playwright-report/**",
    "tests/fixtures/ticker-traffic/.next/**",
    "tests/fixtures/ticker-traffic/next-env.d.ts",
  ]),
]);

export default eslintConfig;
