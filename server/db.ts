import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from "@shared/schema";

const { Pool } = pg;

// In production, use the Neon external database.
// In development, fall back to the local Replit database (DATABASE_URL with helium host).
const rawUrl = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error(
    "No database URL found. Set NEON_DATABASE_URL (production) or DATABASE_URL (development).",
  );
}

// In development, the internal 'helium' hostname may not resolve — substitute with direct IP.
// In production (Neon), the URL won't contain 'helium' so this is a no-op.
const resolvedUrl = rawUrl
  .replace(/(@|\/)helium(\/|:|$)/g, (_, pre, post) => `${pre}172.31.116.4${post}`)
  .replace(/[&?]channel_binding=[^&]*/g, '');

export const pool = new Pool({
  connectionString: resolvedUrl,
  ssl: resolvedUrl.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export const db = drizzle({ client: pool, schema });
