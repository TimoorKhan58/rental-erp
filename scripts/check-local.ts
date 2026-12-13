/** Read-only preflight for a local Windows installation. Never print credentials. */
import { loadEnvConfig } from "@next/env";
import { Client } from "pg";
import { readdirSync } from "node:fs";
import { SEED_NOTIFICATION_TEMPLATES, SEED_ROLES } from "../prisma/seed-data";

async function main() {
  loadEnvConfig(process.cwd(), true);
  const { env } = await import("../src/shared/config/env");
  const { hostname } = new URL(env.DATABASE_URL);
  if (
    !["local", "development", "test"].includes(env.APP_ENV) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  ) {
    throw new Error("local-only");
  }
  const origin = "http://localhost:3000";
  const problems: string[] = [];
  if (env.APP_URL !== origin || env.BETTER_AUTH_URL !== origin) {
    problems.push(
      "Set APP_URL and BETTER_AUTH_URL to http://localhost:3000 in your local environment. Restart the existing server.",
    );
  }
  if (env.SECURE_COOKIES)
    problems.push(
      "Your cookie settings require HTTPS. Check your local URL and environment.",
    );
  const db = new Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
  });
  await db.connect();
  try {
    await db.query("BEGIN READ ONLY");
    const migrations = await db.query(
      'SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL',
    );
    const applied = new Set(migrations.rows.map((r) => r.migration_name));
    const pending = readdirSync("prisma/migrations", {
      withFileTypes: true,
    }).filter((d) => d.isDirectory() && !applied.has(d.name));
    if (pending.length)
      problems.push(
        pending.length +
          " pending migrations. Check npm run db:status before proceeding.",
      );
    else {
      const roles = await db.query("SELECT name FROM roles");
      const missing = SEED_ROLES.filter(
        (r) => !roles.rows.some((row) => row.name === r.name),
      );
      if (missing.length)
        problems.push(
          "Missing roles: " + missing.map((r) => r.name).join(", "),
        );
      const templates = await db.query(
        'SELECT "eventKey", enabled FROM notification_templates',
      );
      const inactive = SEED_NOTIFICATION_TEMPLATES.filter(
        (t) =>
          !templates.rows.some((r) => r.eventKey === t.eventKey && r.enabled),
      );
      if (inactive.length)
        problems.push(
          "Missing or disabled workflow templates: " +
            inactive.map((t) => t.eventKey).join(", "),
        );
      const businesses = await db.query(
        'SELECT slug FROM organizations WHERE "isActive" ORDER BY slug',
      );
      if (!businesses.rowCount) problems.push("No active business found.");
      else
        console.log(
          "Active business slugs:",
          businesses.rows.map((b) => b.slug).join(", "),
        );
      if ((businesses.rowCount ?? 0) > 1)
        console.log(
          "Choose ADMIN_ORGANIZATION before creating an administrator.",
        );
    }
    await db.query("ROLLBACK");
  } finally {
    await db.end();
  }
  for (const issue of problems) console.error(issue);
  if (problems.length) process.exitCode = 1;
  else
    console.log(
      "Local URLs, migrations, reference roles, workflow templates and active business check passed.",
    );
}

main().catch((error: unknown) => {
  const code = (error as { code?: string }).code;
  console.error(
    error instanceof Error && error.message === "local-only"
      ? "This command only checks a local development database."
      : code === "42P01"
        ? "Database tables are missing. Check npm run db:status."
        : "Could not complete local checks. Verify PostgreSQL, DATABASE_URL and read access.",
  );
  process.exitCode = 1;
});
