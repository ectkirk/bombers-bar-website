import { Pool, QueryResult, QueryResultRow } from 'pg';
import { logger } from '@/lib/utils/logger';

const DB_DEFAULTS = {
  POOL_MIN: 2,
  POOL_MAX: 10,
  IDLE_TIMEOUT_MS: 30000,
  CONNECTION_TIMEOUT_MS: 10000,
  STATEMENT_TIMEOUT_MS: 30000,
} as const;

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not set');
    }

    pool = new Pool({
      connectionString,
      min: DB_DEFAULTS.POOL_MIN,
      max: DB_DEFAULTS.POOL_MAX,
      connectionTimeoutMillis: DB_DEFAULTS.CONNECTION_TIMEOUT_MS,
      idleTimeoutMillis: DB_DEFAULTS.IDLE_TIMEOUT_MS,
      statement_timeout: DB_DEFAULTS.STATEMENT_TIMEOUT_MS,
    });

    pool.on('error', (err) => {
      logger.error('Unexpected database pool error', err, { module: 'DB' });
    });
  }
  return pool;
}

export { getPool };

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function query<T>(text: string, params?: unknown[]): Promise<T[]> {
  const client = await getPool().connect();
  try {
    const result = await client.query(text, params);
    return result.rows;
  } finally {
    client.release();
  }
}

export async function queryOne<T>(text: string, params?: unknown[]): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function queryRaw<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const client = await getPool().connect();
  try {
    return await client.query<T>(text, params);
  } finally {
    client.release();
  }
}

export async function transaction<T>(
  callback: (execute: typeof queryRaw) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const execute = async <R extends QueryResultRow>(
      text: string,
      params?: unknown[]
    ): Promise<QueryResult<R>> => client.query<R>(text, params);
    const result = await callback(execute);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
