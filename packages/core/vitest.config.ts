import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    fileParallelism: false,
    env: {
      TZ: "UTC",
      NODE_ENV: "test",
    },
  },
});
