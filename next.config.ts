import type { NextConfig } from "next";

// Fail the deployment with a clear message instead of every sign-in after it.
if (process.env.VERCEL && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is not set. Add one under Settings > Environment Variables.");
}

const nextConfig: NextConfig = {
  // PGlite loads its WebAssembly file from its own package folder, so it can't be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Keep `next dev` from writing an AGENTS.md file into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The development badge covers the chat's Send button. Errors still show up without it.
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
