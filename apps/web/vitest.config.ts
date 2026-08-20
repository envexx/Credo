import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { DATABASE_URL: "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" },
    fileParallelism: false,
    maxWorkers: 1,
  },
});
