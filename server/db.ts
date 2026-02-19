import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '@shared/schema';

const { Pool } = pg;

// Connection string from user
const connectionString = "postgresql://postgres:%40Dt.152003%2F33@db.egtmqrliupgdgzebblhy.supabase.co:5432/postgres";

export const pool = new Pool({ 
  connectionString,
  connectionTimeoutMillis: 10000,
  ssl: { 
    rejectUnauthorized: false
  }
});

// Create a fallback mock for storage if DB is unreachable to allow login
// But we want to fix the real issue.
export const db = drizzle(pool, { schema });
