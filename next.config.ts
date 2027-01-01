import type { NextConfig } from "next";
import { contentPolicy } from "./lib/content-policy";
import { movedAddresses } from "./lib/instruments/href";
import { LAB_REDIRECTS } from "./lib/model-lab/ia";

const distDir = process.env.NEXT_DIST_DIR?.trim();

// The addresses people try first for a legal page.
const LEGAL_REDIRECTS = ["terms", "privacy", "cookies"].map((slug) => ({ source: `/${slug}`, destination: `/legal/${slug}`, permanent: false }));

const nextConfig: NextConfig = {
  // Keep the development overlay from covering the atlas's bottom-left disclosure.
  devIndicators: false,
  ...(distDir ? { distDir } : {}),
  // Since Next 16.3 the build type-checks every file of its tsconfig, tests included. This is the
  // project `npm run typecheck` checks; tests compile on their own in `npm test`.
  typescript: { tsconfigPath: "tsconfig.typecheck.json" },
  // AGENTS.md is written by people: `next dev` must not add its own blocks to it.
  agentRules: false,
  // `graph`: a page gets its own styles in more, smaller files. By default the bundler packs styles of unrelated pages together, and
  // which ones changes when a file moves. It does not keep the order of the files: e2e/style-order.spec.ts holds that no look needs it.
  experimental: { agentUpgrade: false, cssChunking: 'graph' },
  allowedDevOrigins: [
    "127.0.0.1",
    "172.23.117.103",
  ],
  // Builds the page that ends the chat's login inside its own route (components/assistant/frame/document.ts).
  serverExternalPackages: ["esbuild"],
  // The old addresses of an instrument's page (lib/instruments/kinds.ts) and of the Model Lab (lib/model-lab/ia.ts) open
  // their new place. Here rather than in a page, so that the answer is a real redirect.
  async redirects() {
    return [...LAB_REDIRECTS, ...LEGAL_REDIRECTS, ...movedAddresses()];
  },
  // The page that ends the chat's login sends its own policy (components/assistant/frame/document.ts), so it
  // is left out here. The match ignores letter case; proxy.ts has the names with a capital letter.
  async headers() {
    return [
      {
        source: "/((?!assistant-connect$).*)",
        headers: [{ key: "Content-Security-Policy", value: contentPolicy() }],
      },
    ];
  },
};

export default nextConfig;
