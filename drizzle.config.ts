import { defineConfig } from "drizzle-kit";

// Migrations prefer a direct connection. Neon provides both kinds of URL.
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (process.env.VERCEL && !url) {
  throw new Error("DATABASE_URL is not set. Add a Postgres database to the project, for example Neon under Storage.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  dbCredentials: url ? { url } : undefined,
});
