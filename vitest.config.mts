import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Every test file gets its own in-memory Postgres, so files can run in parallel.
    // Starting one takes a second or two, and much longer on a busy machine.
    testTimeout: 60_000,
    env: {
      PGLITE_DIR: "memory://",
      SESSION_SECRET: "test-secret",
      DATABASE_URL: "",
      // No test may call a real model, even when a key is set on this machine.
      GEMINI_API_KEY: "",
      ANTHROPIC_API_KEY: "",
    },
  },
});
