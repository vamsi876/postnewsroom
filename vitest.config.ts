import { defineConfig } from "vitest/config";

const databaseUrl =
  process.env.DATABASE_URL_TEST ??
  "postgresql://postnewsroom:postnewsroom@127.0.0.1:5432/postnewsroom_test";

export default defineConfig({
  test: {
    environment: "node",
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 40_000,
    globalSetup: "./vitest.global-setup.ts",
    env: {
      DATABASE_URL: databaseUrl,
      TOKEN_ENCRYPTION_KEY: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      REDIS_URL: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
      DATA_DIR: "/tmp/postnewsroom-test-data",
      ALLOW_DEMO_ACCOUNTS: "true",
      ALLOW_REGISTRATION: "true",
      APP_URL: "http://localhost:3000",
      NODE_ENV: "test",
    },
  },
});
