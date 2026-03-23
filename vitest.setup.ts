import { config } from 'dotenv';

config({ path: '.env.local' });
config(); // also load .env if it exists

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

import { beforeAll, afterAll } from 'vitest';

const needsDb = !!process.env.DATABASE_URL;

if (needsDb) {
  const { getPool, closePool } = await import('./lib/db');

  beforeAll(async () => {
    const pool = getPool();
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await closePool();
  });
}
