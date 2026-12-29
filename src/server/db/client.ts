import { mkdir } from "node:fs/promises";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** A connection or an open transaction. Queries work the same on both. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const options = { schema, casing: "snake_case" } as const;

/** Production: any Postgres, given by DATABASE_URL. Migrations run at deploy time. */
async function connectToPostgres(connectionString: string): Promise<Db> {
  const [{ Pool }, { drizzle }] = await Promise.all([import("pg"), import("drizzle-orm/node-postgres")]);
  const pool = new Pool({ connectionString, max: 5 });
  // Hosted databases close idle connections, for example when they go to sleep. The pool opens new
  // ones, but without a listener the event would crash the server.
  pool.on("error", (error) => console.warn(`Lost an idle database connection: ${error.message}`));
  return drizzle(pool, options);
}

/**
 * Local development and tests: PGlite, which is Postgres compiled to
 * WebAssembly. It runs inside this process and saves to a folder, so there is
 * nothing to install and the SQL is the same as in production.
 */
async function connectToPglite(dataDir: string): Promise<Db> {
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  if (!dataDir.startsWith("memory://")) await mkdir(dataDir, { recursive: true });
  const db = drizzle(await PGlite.create(dataDir), options);
  await migrate(db, { migrationsFolder: "drizzle" });
  return db;
}

function connect(): Promise<Db> {
  const { DATABASE_URL, PGLITE_DIR, VERCEL } = process.env;
  if (DATABASE_URL) return connectToPostgres(DATABASE_URL);
  // Vercel functions have no lasting disk, so falling back to a folder there would lose data.
  if (VERCEL) throw new Error("DATABASE_URL is not set.");
  return connectToPglite(PGLITE_DIR || ".data/postgres");
}

// Kept on globalThis because Next.js reloads modules in development, and a
// PGlite folder must only ever be opened once.
const shared = globalThis as typeof globalThis & { plannerDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  shared.plannerDb ??= connect().catch((error) => {
    shared.plannerDb = undefined;
    throw error;
  });
  return shared.plannerDb;
}
