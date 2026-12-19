import { env, applyD1Migrations, type D1Migration } from "cloudflare:test";
import { beforeAll } from "vitest";
import type { Env } from "../src/env";
import seedSql from "../seed/seed.sql?raw";

type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };

const testEnv = env as unknown as TestEnv;

let seeded = false;

/** Split seed SQL into statements while respecting quoted string literals. */
function splitSql(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inString = false;
  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];
    current += char;
    if (inString) {
      if (char === "'") {
        if (sql[index + 1] === "'") {
          current += sql[index + 1];
          index += 1;
        } else {
          inString = false;
        }
      }
    } else if (char === "'") {
      inString = true;
    } else if (char === ";") {
      const cleaned = current
        .slice(0, -1)
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim();
      if (cleaned) statements.push(cleaned);
      current = "";
    }
  }
  return statements;
}

async function seedDatabase(): Promise<void> {
  if (seeded) return;
  seeded = true;
  await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
  const existing = await testEnv.DB.prepare(
    "SELECT COUNT(*) AS count FROM applications",
  ).first<{ count: number }>();
  if (Number(existing?.count ?? 0) > 0) return;

  const statements: D1PreparedStatement[] = [];
  for (const sql of splitSql(seedSql)) {
    if (sql.startsWith("INSERT OR IGNORE INTO ")) {
      statements.push(testEnv.DB.prepare(sql));
    }
  }

  for (let index = 0; index < statements.length; index += 100) {
    await testEnv.DB.batch(statements.slice(index, index + 100));
  }
}

beforeAll(async () => {
  await seedDatabase();
});
