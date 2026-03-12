import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from "@shared/schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Bypass broken internal DNS: substitute the 'helium' hostname with its actual IP.
// The DNS entry for 'helium' can go missing after container migrations; the server
// is always reachable at 172.31.116.4 on port 5432.
const resolvedUrl = process.env.DATABASE_URL.replace(
  /(@|\/)helium(\/|:|$)/g,
  (match, pre, post) => `${pre}172.31.116.4${post}`
);

export const pool = new Pool({ connectionString: resolvedUrl });
export const db = drizzle({ client: pool, schema });
