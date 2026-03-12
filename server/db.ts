import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// The internal 'helium' hostname may fail to resolve in this container.
// Substitute it with the direct IP of the PostgreSQL server.
const resolvedUrl = process.env.DATABASE_URL.replace(
  /(@|\/)helium(\/|:|$)/g,
  (match, pre, post) => `${pre}172.31.116.4${post}`
);

export const pool = new Pool({ connectionString: resolvedUrl });
export const db = drizzle({ client: pool, schema });
