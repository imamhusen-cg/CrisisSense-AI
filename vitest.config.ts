import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: ["tests/e2e/**", "tests/backend-contract/**"],
    environment: "node",
    testTimeout: 15000,
  },
});
