import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(path.join(root, "migrations"));
      return {
        main: path.join(root, "src/index.ts"),
        wrangler: { configPath: path.join(root, "wrangler.jsonc") },
        miniflare: {
          // The bundled workerd binary predates the production compatibility date.
          compatibilityDate: "2026-08-22",
          bindings: {
            TEST_MIGRATIONS: migrations,
            ENVIRONMENT: "test",
            ADMIN_API_TOKEN: "test-admin-token",
            RATE_LIMIT_ENABLED: "true",
            SCHEDULER_ENABLED: "false",
          },
        },
      };
    }),
  ],
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
