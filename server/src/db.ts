import { readFile } from 'node:fs/promises';
import type { Pool } from 'pg';

/** Opens the PostgreSQL pool and applies schema.sql (idempotent) before serving. */
export async function connectDb(url: string): Promise<Pool> {
  const { default: pg } = await import('pg');
  const pool: Pool = new pg.Pool({ connectionString: url, max: 8 });
  const schema = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  return pool;
}

/** Postgres unique-violation helper: returns the violated index name, if any. */
export function uniqueViolation(e: unknown): string | null {
  const err = e as { code?: string; constraint?: string };
  return err?.code === '23505' ? (err.constraint ?? 'unique') : null;
}
