import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from "@shared/schema";

const { Pool } = pg;

// DATABASE_URL must point to Neon in both dev and production.
// Set it in Replit Secrets to:
// postgresql://neondb_owner:...@ep-red-waterfall-adkm5esy-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require
const rawUrl = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;

if (!rawUrl) {
  throw new Error("DATABASE_URL or NEON_DATABASE_URL must be set.");
}

// Strip unsupported channel_binding param if present
const resolvedUrl = rawUrl.replace(/[&?]channel_binding=[^&]*/g, '');

const isNeon = resolvedUrl.includes('neon.tech');

export const pool = new Pool({
  connectionString: resolvedUrl,
  ssl: isNeon ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export const db = drizzle({ client: pool, schema });
